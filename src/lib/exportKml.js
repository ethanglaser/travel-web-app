function escapeXml(str) {
  return String(str).replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]))
}

export function highlightsToKml(highlights, name = 'Spin the Globe pins') {
  const placemarks = highlights
    .filter(h => h.kind !== 'divider' && h.latitude != null && h.longitude != null)
    .map(h => `  <Placemark>
    <name>${escapeXml(h.name)}</name>
    ${h.note ? `<description>${escapeXml(h.note)}</description>` : ''}
    <Point><coordinates>${h.longitude},${h.latitude},0</coordinates></Point>
  </Placemark>`)
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>${escapeXml(name)}</name>
${placemarks}
</Document>
</kml>`
}

export function downloadKml(highlights, name = 'Spin the Globe pins') {
  const kml = highlightsToKml(highlights, name)
  const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'pins'}.kml`
  a.click()
  URL.revokeObjectURL(url)
}
