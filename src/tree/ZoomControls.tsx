interface ZoomControlsProps {
  percent: number
  zoomBy: (factor: number) => void
  showAll: () => void
}

export function ZoomControls({ percent, zoomBy, showAll }: ZoomControlsProps) {
  return (
    <div className="zoom-controls">
      <button type="button" onClick={() => zoomBy(1 / 1.4)} aria-label="Zoom out">−</button>
      <output aria-label="Zoom level">{percent}%</output>
      <button type="button" onClick={() => zoomBy(1.4)} aria-label="Zoom in">+</button>
      <button type="button" onClick={showAll}>Show all</button>
    </div>
  )
}
