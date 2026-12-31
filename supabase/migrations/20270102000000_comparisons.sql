/*
 * Two owners can look for people who are in both of their trees, without seeing each other's tree.
 * All of it happens here: the app only ever gets someone's own people, how sure Kin is, and what the two have in common.
 * Nobody can read these tables, not even their own rows. Only the functions at the end can.
 */

create table public.comparisons (
  -- The secret part of the link, until someone accepts it.
  id uuid primary key default gen_random_uuid(),
  tree_a_id uuid not null references public.trees (id) on delete cascade,
  tree_b_id uuid references public.trees (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  -- Looking again and again with made-up people would be a way to guess what is in a tree.
  looks_on date,
  looks smallint not null default 0,
  constraint comparisons_two_trees check (tree_a_id <> tree_b_id),
  constraint comparisons_accepted check ((tree_b_id is null) = (accepted_at is null))
);

create unique index comparisons_trees on public.comparisons (least(tree_a_id, tree_b_id), greatest(tree_a_id, tree_b_id)) where tree_b_id is not null;
create index comparisons_tree_a on public.comparisons (tree_a_id);
create index comparisons_tree_b on public.comparisons (tree_b_id);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  comparison_id uuid not null references public.comparisons (id) on delete cascade,
  person_a_id uuid not null references public.people (id) on delete cascade,
  person_b_id uuid not null references public.people (id) on delete cascade,
  score smallint not null check (score between 0 and 100),
  agrees text[] not null default '{}',
  differs text[] not null default '{}',
  answer_a text check (answer_a in ('yes', 'no')),
  answer_b text check (answer_b in ('yes', 'no')),
  unique (comparison_id, person_a_id, person_b_id)
);

create index matches_person_a on public.matches (person_a_id);
create index matches_person_b on public.matches (person_b_id);

revoke all on public.comparisons, public.matches from public, anon, authenticated;
grant all on public.comparisons, public.matches to service_role;
alter table public.comparisons enable row level security;
alter table public.matches enable row level security;

-- Finding the same person ----------------------------------------------------

/* The words of a name, spelled so that Vicente and Bicente, or López and Lopes, come out the same. Works for any script. */
create function private.name_words(name text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  with words as (
    select word from regexp_split_to_table(
      translate(lower(name), 'áàâäãåāÁÀÂÄÃÅĀéèêëēÉÈÊËĒíìîïīÍÌÎÏĪóòôöõøōÓÒÔÖÕØŌúùûüūÚÙÛÜŪñÑçÇýÿÝ', 'aaaaaaaaaaaaaaeeeeeeeeeeiiiiiiiiiioooooooooooooouuuuuuuuuunnccyyy'),
      '[[:space:][:punct:]’‘“”´]+') word
  ), kept as (
    select word from words
    where word <> '' and word !~ '^[a-z]$' and word <> all (array[
      'de', 'del', 'la', 'las', 'los', 'da', 'do', 'dos', 'das', 'di', 'du', 'van', 'von', 'der', 'den',
      'unknown', 'desconocido', 'desconocida', 'nn', 'sn', 'jr', 'sr'])
  ), sounds as (
    select regexp_replace(
      translate(
        regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(word,
          'ph', 'f', 'g'), 'ch', '#', 'g'), 'c(?=[ei])', 's', 'g'), 'qu(?=[ei])|ck', 'k', 'g'), 'g(?=[ei])', 'j', 'g'),
        'zvwcqyh', 'sbbkki'),
      '(.)\1+', '\1', 'g') as word
    from kept
  )
  select coalesce(array_agg(distinct word), '{}') from sounds where word <> ''
$$;

-- The next two run for every pair. Without a search path of their own, which they don't need, they become part of the query.
create function private.shared_words(a text[], b text[])
returns int
language sql
immutable
as $$
  select count(*)::int from unnest(a) word where word = any (b)
$$;

/* How much two dates speak for the same person. Nothing when either is not known. */
create function private.date_points(year_a int, month_a int, day_a int, precision_a text, year_b int, month_b int, day_b int, precision_b text)
returns numeric
language sql
immutable
as $$
  select case
    when precision_a in ('before', 'after') or precision_b in ('before', 'after') then 0
    when year_a is null or year_b is null then
      case when day_a is null or day_b is null then 0 when month_a = month_b and day_a = day_b then 3.5 else -2.5 end
    when precision_a = 'about' or precision_b = 'about' then
      case when abs(year_a - year_b) <= 2 then 1.2 when abs(year_a - year_b) <= 5 then 0.5 when abs(year_a - year_b) <= 10 then -1 else -5 end
    when year_a = year_b then
      case when day_a is null or day_b is null then 2.5 when month_a = month_b and day_a = day_b then 5 else 1 end
    -- The same day with another year is more likely a typing mistake.
    when month_a = month_b and day_a = day_b then 1
    when abs(year_a - year_b) = 1 then 0.7
    when abs(year_a - year_b) = 2 then 0
    when abs(year_a - year_b) <= 10 then -3
    else -6
  end
$$;

/*
 * People who may be in both trees, each at most once, with how sure that is in percent.
 * Every clue adds or takes points, and the points become a chance. A first name has to match.
 * Names alone never get past 70: plenty of people share one.
 * Leaves out pairs of a comparison that someone said no to, and people someone said yes to.
 */
create function private.find_matches(tree_a uuid, tree_b uuid, comparison uuid default null)
returns table (person_a_id uuid, person_b_id uuid, score int, agrees text[], differs text[])
language plpgsql
security definer
set search_path = ''
as $$
-- The results have the same names as columns below.
#variable_conflict use_column
begin
  -- Tables rather than one long query: the planner has to know how much each step gives, or it takes minutes.
  drop table if exists pg_temp.persons, pg_temp.words, pg_temp.named, pg_temp.families, pg_temp.pairs, pg_temp.alike, pg_temp.parents, pg_temp.relatives, pg_temp.known, pg_temp.common;

  create temp table persons on commit drop as
    select *, private.name_words(given_name) as given, private.name_words(family_name) as family, private.name_words(birth_place) as place
    from public.people where tree_id in (tree_a, tree_b) and removed_at is null;
  analyze pg_temp.persons;

  create temp table words on commit drop as
    select id, tree_id, unnest(given) as word from pg_temp.persons;
  analyze pg_temp.words;

  create temp table named on commit drop as
    select a.id as a, b.id as b, count(*)::int as given_hits
    from pg_temp.words a join pg_temp.words b on b.word = a.word and b.tree_id = tree_b
    where a.tree_id = tree_a
      and not exists (
        select from public.matches old
        where old.comparison_id = comparison and old.person_a_id = a.id and old.person_b_id = b.id and 'no' in (old.answer_a, old.answer_b)
      )
    group by a.id, b.id;
  analyze pg_temp.named;

  create temp table families on commit drop as
    select a.id as a, b.id as b, count(*)::int as family_hits
    from (select id, unnest(family) as word from pg_temp.persons where tree_id = tree_a) a
    join (select id, unnest(family) as word from pg_temp.persons where tree_id = tree_b) b on b.word = a.word
    group by a.id, b.id;
  analyze pg_temp.families;

  create temp table pairs on commit drop as
    select named.*, coalesce(family_hits, 0) as family_hits, least(cardinality(x.family), cardinality(y.family)) as family_least,
      x.birth_month = y.birth_month and x.birth_day = y.birth_day as is_same_day
    from pg_temp.named
    join pg_temp.persons x on x.id = named.a
    join pg_temp.persons y on y.id = named.b
    left join pg_temp.families on families.a = named.a and families.b = named.b;
  analyze pg_temp.pairs;

  create temp table alike on commit drop as
    select a, b from pg_temp.pairs where family_hits > 0 or family_least = 0;
  analyze pg_temp.alike;

  create temp table parents on commit drop as
    select link.child_id as id, link.parent_id as other from public.parent_links link
    join pg_temp.persons p on p.id = link.parent_id and p.given <> '{}' join pg_temp.persons c on c.id = link.child_id
    where link.kind in ('birth', 'adoptive');
  analyze pg_temp.parents;

  create temp table relatives on commit drop as
    select id, 'parents' as kind, other from pg_temp.parents
    union select link.parent_id, 'children', link.child_id from public.parent_links link
      join pg_temp.persons c on c.id = link.child_id and c.given <> '{}' where link.kind in ('birth', 'adoptive')
    union select x.id, 'siblings', y.id from pg_temp.parents x join pg_temp.parents y on y.other = x.other and y.id <> x.id join pg_temp.persons p on p.id = y.id and p.given <> '{}'
    union select person_a_id, 'partner', person_b_id from public.partnerships join pg_temp.persons p on p.id = person_b_id and p.given <> '{}'
    union select person_b_id, 'partner', person_a_id from public.partnerships join pg_temp.persons p on p.id = person_a_id and p.given <> '{}';
  analyze pg_temp.relatives;

  create temp table known on commit drop as
    select id, count(*) filter (where kind = 'parents') as parents, count(*) filter (where kind = 'partner') as partners, count(*) filter (where kind = 'children') as children
    from pg_temp.relatives group by id;

  create temp table common on commit drop as
    select x.id as a, y.id as b,
      least(count(distinct x.other) filter (where x.kind = 'parents'), count(distinct y.other) filter (where x.kind = 'parents')) as parents,
      least(count(distinct x.other) filter (where x.kind = 'partner'), count(distinct y.other) filter (where x.kind = 'partner')) as partners,
      least(count(distinct x.other) filter (where x.kind = 'children'), count(distinct y.other) filter (where x.kind = 'children')) as children,
      least(count(distinct x.other) filter (where x.kind = 'siblings'), count(distinct y.other) filter (where x.kind = 'siblings')) as siblings
    from pg_temp.relatives x
    join pg_temp.alike on alike.a = x.other
    join pg_temp.relatives y on y.other = alike.b and y.kind = x.kind
    join pg_temp.named on named.a = x.id and named.b = y.id
    group by x.id, y.id;

  analyze pg_temp.common;

  return query
  with clues as (
    select pairs.*, a.given as given_a, b.given as given_b, a.family as family_a, b.family as family_b,
      private.date_points(a.birth_year, a.birth_month, a.birth_day, a.birth_precision, b.birth_year, b.birth_month, b.birth_day, b.birth_precision) as birth,
      private.date_points(a.death_year, a.death_month, a.death_day, a.death_precision, b.death_year, b.death_month, b.death_day, b.death_precision) as death,
      private.shared_words(a.place, b.place) > 0 as is_same_place,
      coalesce(common.parents, 0) as parents, coalesce(common.partners, 0) as partners, coalesce(common.children, 0) as children, coalesce(common.siblings, 0) as siblings,
      least(ka.parents, kb.parents) as known_parents, least(ka.partners, kb.partners) as known_partners, least(ka.children, kb.children) as known_children
    from pg_temp.pairs
    join pg_temp.persons a on a.id = pairs.a join pg_temp.persons b on b.id = pairs.b
    left join pg_temp.common on common.a = pairs.a and common.b = pairs.b
    left join pg_temp.known ka on ka.id = pairs.a left join pg_temp.known kb on kb.id = pairs.b
    -- Another family name takes more than a first name to make up for.
    where (family_hits > 0 or family_least = 0 or is_same_day or common.a is not null)
      -- Left out only here, because people who were found still say something about their relatives.
      and not exists (
        select from public.matches old
        where old.comparison_id = comparison and (old.person_a_id = pairs.a or old.person_b_id = pairs.b)
          and 'yes' in (old.answer_a, old.answer_b) and coalesce(old.answer_a, 'yes') = 'yes' and coalesce(old.answer_b, 'yes') = 'yes'
      )
  ), points as (
    select *,
      -4.5
      + case
          when given_hits = cardinality(given_a) and given_hits = cardinality(given_b) then case when given_hits > 1 then 3.5 else 2.2 end
          when given_hits = least(cardinality(given_a), cardinality(given_b)) then 1.8
          else 0.3
        end
      + case when family_least = 0 then 0 when family_hits = 0 then -2.5 when family_hits > 1 then 3.5 when family_least = 1 then 2 else 0.8 end
      + birth + death + case when is_same_place then 0.7 else 0 end
      + case when parents > 0 then 2.2 * least(parents, 2) when known_parents >= 2 then -3 when known_parents = 1 then -1 else 0 end
      + case when partners > 0 then 2.2 when known_partners > 0 then -0.7 else 0 end
      + case when children > 0 then 1.4 * least(children, 3) when known_children >= 2 then -1.5 else 0 end
      + 1.0 * least(siblings, 3) as total,
      birth > 0 or death > 0 or parents + partners + children + siblings > 0 as has_proof
    from clues
  ), scored as (
    select *, least(round(100 / (1 + exp(-total)))::int, case when has_proof then 99 else 70 end) as percent from points
  ), ranked as (
    select *, row_number() over (partition by a order by total desc, b) as rank_a, row_number() over (partition by b order by total desc, a) as rank_b
    from scored where percent >= 40
  )
  select a, b, percent,
    array_remove(array[
      case when given_hits = cardinality(given_a) and given_hits = cardinality(given_b) then 'given_name' else 'part_of_given_name' end,
      case when family_hits > 0 then 'family_name' end,
      case when birth >= 3.5 then 'birthday' when birth >= 2.5 then 'birth_year' when birth > 0 then 'birth_about' end,
      case when is_same_place then 'birth_place' end,
      case when death >= 2.5 then 'death' end,
      case when parents > 0 then 'parents' end,
      case when partners > 0 then 'partner' end,
      case when children > 0 then 'children' end,
      case when siblings > 0 then 'siblings' end
    ], null),
    array_remove(array[
      case when family_least > 0 and family_hits = 0 then 'family_name' end,
      case when birth < 0 then 'birth' end,
      case when death < 0 then 'death' end,
      case when parents = 0 and known_parents > 0 then 'parents' end,
      case when partners = 0 and known_partners > 0 then 'partner' end
    ], null)
  from ranked where rank_a = 1 and rank_b = 1
  order by percent desc, a
  limit 300;
end
$$;

-- What the app can do --------------------------------------------------------

/* The comparisons of whoever asks, seen from their side. Empty for accounts that are not approved, and once the other one isn't. */
create function private.my_comparisons()
returns table (id uuid, is_a boolean, my_tree uuid, other_tree uuid, other_user uuid, other_name text, expires_at timestamptz, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select comparison.id, mine.id = comparison.tree_a_id, mine.id, other.id, other.owner_id, account.name, comparison.expires_at, comparison.created_at
  from public.comparisons comparison
  join public.trees mine on mine.id in (comparison.tree_a_id, comparison.tree_b_id) and mine.owner_id = (select auth.uid())
  left join public.trees other on other.id = case when mine.id = comparison.tree_a_id then comparison.tree_b_id else comparison.tree_a_id end
  left join public.accounts account on account.user_id = other.owner_id
  where (select private.is_approved())
    and case when comparison.accepted_at is null then comparison.expires_at > now() else account.status = 'approved' end
$$;

/* Looks for matches. What was answered stays, and people who were found are not offered to someone else. */
create function private.look_for_matches(comparison uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  trees public.comparisons;
begin
  select * into trees from public.comparisons where id = comparison for update;
  if (select max(count) from (select count(*) from public.people where tree_id in (trees.tree_a_id, trees.tree_b_id) and removed_at is null group by tree_id) sizes) > 1500 then
    raise exception 'Trees with more than 1500 people cannot be compared' using errcode = 'check_violation', constraint = 'comparisons_size';
  end if;
  if trees.looks_on = current_date and trees.looks >= 10 then
    raise exception 'These trees were compared too often today' using errcode = 'check_violation', constraint = 'comparisons_looks';
  end if;
  update public.comparisons set looks = case when looks_on = current_date then looks + 1 else 1 end, looks_on = current_date where id = comparison;
  delete from public.matches where comparison_id = comparison and answer_a is null and answer_b is null;
  insert into public.matches (comparison_id, person_a_id, person_b_id, score, agrees, differs)
  select comparison, found.person_a_id, found.person_b_id, found.score, found.agrees, found.differs
  from private.find_matches(trees.tree_a_id, trees.tree_b_id, comparison) found;
end
$$;

/* Starts a comparison that waits for whoever opens its link. */
create function public.create_comparison(tree uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if not private.is_approved() or tree not in (select private.owned_trees()) then
    raise exception 'Only the owner can compare a tree' using errcode = 'insufficient_privilege';
  end if;
  delete from public.comparisons where tree_a_id = tree and accepted_at is null and expires_at <= now();
  if (select count(*) from public.comparisons where tree_a_id = tree and accepted_at is null) >= 20 then
    raise exception 'Too many links are still waiting' using errcode = 'check_violation', constraint = 'comparisons_waiting';
  end if;
  insert into public.comparisons (tree_a_id) values (tree) returning id into new_id;
  return new_id;
end
$$;

/* Who sent a link, if it still waits for whoever asks. */
create function public.look_at_comparison(comparison uuid)
returns table (invited_by text)
language sql
stable
security definer
set search_path = ''
as $$
  select owner.name
  from public.comparisons
  join public.trees tree on tree.id = comparisons.tree_a_id
  join public.accounts owner on owner.user_id = tree.owner_id and owner.status = 'approved'
  where comparisons.id = comparison and accepted_at is null and expires_at > now()
    and owner.user_id <> (select auth.uid()) and (select private.is_approved())
$$;

/* Compares one of someone's own trees with the one behind a link. Returns the comparison, or nothing if the link doesn't work. */
create function public.accept_comparison(comparison uuid, tree uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  other uuid;
  existing uuid;
begin
  if not private.is_approved() or tree not in (select private.owned_trees()) then
    raise exception 'Only the owner can compare a tree' using errcode = 'insufficient_privilege';
  end if;
  -- Locked first, so that only one person can use the link.
  select tree_a_id into other from public.comparisons where id = comparison and accepted_at is null for update;
  if not found or not exists (select from public.look_at_comparison(comparison)) then
    return null;
  end if;
  select id into existing from public.comparisons where (tree_a_id = tree and tree_b_id = other) or (tree_a_id = other and tree_b_id = tree);
  if found then
    delete from public.comparisons where id = comparison;
    return existing;
  end if;
  update public.comparisons set tree_b_id = tree, accepted_at = now() where id = comparison;
  perform private.look_for_matches(comparison);
  return comparison;
end
$$;

/* Compares someone's own tree with one they already see in full, which needs no link: it shows them nothing new. */
create function public.compare_with_shared(tree uuid, shared_tree uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  result uuid;
begin
  if not private.is_approved() or tree not in (select private.owned_trees())
    or shared_tree not in (select private.fully_viewable_trees()) or shared_tree in (select private.owned_trees()) then
    raise exception 'Only an own tree can be compared with one that is shared in full' using errcode = 'insufficient_privilege';
  end if;
  select id into result from public.comparisons
    where (tree_a_id = tree and tree_b_id = shared_tree) or (tree_a_id = shared_tree and tree_b_id = tree);
  if not found then
    insert into public.comparisons (tree_a_id, tree_b_id, accepted_at) values (tree, shared_tree, now()) returning id into result;
    perform private.look_for_matches(result);
  end if;
  return result;
end
$$;

/* Looks again, after either tree changed. */
create function public.compare_again(comparison uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select from private.my_comparisons() mine where mine.id = comparison and mine.other_tree is not null) then
    raise exception 'That comparison is not yours' using errcode = 'insufficient_privilege';
  end if;
  perform private.look_for_matches(comparison);
end
$$;

/* Someone's comparisons, newest first. The other tree is only named to people who can open it. */
create function public.list_comparisons()
returns table (
  id uuid, tree_id uuid, tree_name text, is_accepted boolean, other_name text, expires_at timestamptz,
  other_tree_id uuid, is_shared boolean, to_answer int, waiting int, confirmed int
)
language sql
stable
security definer
set search_path = ''
as $$
  select mine.id, mine.my_tree, tree.name, mine.other_tree is not null, mine.other_name, mine.expires_at,
    case when mine.other_tree in (select private.viewable_trees()) then mine.other_tree end,
    exists (select from public.tree_members where tree_members.tree_id = mine.my_tree and user_id = mine.other_user),
    count(*) filter (where answers.mine is null and answers.other is distinct from 'no')::int,
    count(*) filter (where answers.mine = 'yes' and answers.other is null)::int,
    count(*) filter (where answers.mine = 'yes' and answers.other = 'yes')::int
  from private.my_comparisons() mine
  join public.trees tree on tree.id = mine.my_tree
  left join lateral (
    select case when mine.is_a then answer_a else answer_b end as mine, case when mine.is_a then answer_b else answer_a end as other
    from public.matches
    join public.people a on a.id = person_a_id and a.removed_at is null
    join public.people b on b.id = person_b_id and b.removed_at is null
    where comparison_id = mine.id
  ) answers on true
  group by mine.id, mine.my_tree, tree.name, mine.other_tree, mine.other_user, mine.other_name, mine.expires_at, mine.created_at
  order by mine.created_at desc
$$;

/*
 * The people who may be in both trees, as whoever asks may see them: their own person, never the other one,
 * unless that whole tree is shared with them. What the other one answered shows once they answered too, so that nobody just agrees.
 */
create function public.list_matches(comparison uuid)
returns table (
  id uuid, person_id uuid, score int, agrees text[], differs text[], answer text, has_other_answered boolean, other_answer text,
  other_person_id uuid, other_person_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select match.id, person.id, match.score::int, match.agrees, match.differs, side.mine, side.other is not null,
    case when side.mine is not null then side.other end,
    case when side.is_open then other.id end,
    case when side.is_open then trim(other.given_name || ' ' || other.family_name) end
  from private.my_comparisons() mine
  join public.matches match on match.comparison_id = mine.id
  join public.people person on person.id = case when mine.is_a then person_a_id else person_b_id end and person.removed_at is null
  join public.people other on other.id = case when mine.is_a then person_b_id else person_a_id end and other.removed_at is null
  cross join lateral (
    select case when mine.is_a then answer_a else answer_b end as mine,
      case when mine.is_a then answer_b else answer_a end as other,
      mine.other_tree in (select private.fully_viewable_trees()) as is_open
  ) side
  where mine.id = comparison
  order by match.score desc, person.id
$$;

/* Says whether two people are the same, or takes the answer back. */
create function public.answer_match(match uuid, answer text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.matches set
    answer_a = case when mine.is_a then answer else answer_a end,
    answer_b = case when mine.is_a then answer_b else answer end
  from private.my_comparisons() mine
  where matches.id = match and matches.comparison_id = mine.id;
  if not found then
    raise exception 'That match is not yours' using errcode = 'insufficient_privilege';
  end if;
end
$$;

/* Shares someone's tree with the other one, whose address they may not know. Only once both agree about a person. False if they already have it. */
create function public.share_compared(comparison uuid, member_role text, member_limits jsonb default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  mine record;
begin
  select * into mine from private.my_comparisons() own where own.id = comparison;
  if not found or not exists (select from public.matches where comparison_id = comparison and answer_a = 'yes' and answer_b = 'yes') then
    raise exception 'Both have to confirm someone first' using errcode = 'insufficient_privilege';
  end if;
  insert into public.tree_members (tree_id, user_id, role, limits) values (mine.my_tree, mine.other_user, member_role, member_limits)
    on conflict (tree_id, user_id) do nothing;
  return found;
end
$$;

/* Ends a comparison for both, with everything they answered. */
create function public.end_comparison(comparison uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select from private.my_comparisons() mine where mine.id = comparison) then
    raise exception 'That comparison is not yours' using errcode = 'insufficient_privilege';
  end if;
  delete from public.comparisons where id = comparison;
end
$$;

revoke execute on function
  private.name_words(text),
  private.shared_words(text[], text[]),
  private.date_points(int, int, int, text, int, int, int, text),
  private.find_matches(uuid, uuid, uuid),
  private.my_comparisons(),
  private.look_for_matches(uuid)
from public;
revoke execute on function
  public.create_comparison(uuid),
  public.look_at_comparison(uuid),
  public.accept_comparison(uuid, uuid),
  public.compare_with_shared(uuid, uuid),
  public.compare_again(uuid),
  public.list_comparisons(),
  public.list_matches(uuid),
  public.answer_match(uuid, text),
  public.share_compared(uuid, text, jsonb),
  public.end_comparison(uuid)
from public, anon, authenticated;
grant execute on function
  public.create_comparison(uuid),
  public.look_at_comparison(uuid),
  public.accept_comparison(uuid, uuid),
  public.compare_with_shared(uuid, uuid),
  public.compare_again(uuid),
  public.list_comparisons(),
  public.list_matches(uuid),
  public.answer_match(uuid, text),
  public.share_compared(uuid, text, jsonb),
  public.end_comparison(uuid)
to authenticated;
