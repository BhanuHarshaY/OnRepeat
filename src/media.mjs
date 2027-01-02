// Blob URLs and in-flight requests belong to one signed-in session.
export function mediaLoader(fetchMedia, signal, onDenied) {
  const cache = new Map()
  const urls = new Set()
  let thumbnails
  signal.addEventListener(
    'abort',
    () => {
      thumbnails?.disconnect()
      for (const url of urls) URL.revokeObjectURL(url)
      urls.clear()
      cache.clear()
    },
    { once: true },
  )

  function source(file) {
    if (!cache.has(file)) {
      const pending = fetchMedia(file)
        .then((response) => response.blob())
        .then((blob) => {
          if (signal.aborted) return
          const url = URL.createObjectURL(blob)
          urls.add(url)
          return url
        })
        .catch((error) => {
          cache.delete(file)
          if (!signal.aborted && [401, 403].includes(error.status)) onDenied()
        })
      cache.set(file, pending)
    }
    return cache.get(file)
  }

  async function load(img, file = img.dataset.media) {
    if (signal.aborted || !img.isConnected) return
    const url = await source(file)
    if (signal.aborted || !img.isConnected) return
    // Keep the muscle map visible if neither the loop nor the still can load.
    const fallback = () => {
      if (img.dataset.still && file !== img.dataset.still) load(img, img.dataset.still)
    }
    if (!url) return fallback()
    img.onerror = fallback
    img.src = url
  }

  return function images(root) {
    if (signal.aborted) return
    if (root.id === 'matchesList' || root.id === 'sheet') {
      thumbnails?.disconnect()
      thumbnails = null
      if (root.id === 'matchesList' && typeof IntersectionObserver !== 'undefined') {
        thumbnails = new IntersectionObserver(
          (entries, observer) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue
              observer.unobserve(entry.target)
              load(entry.target)
            }
          },
          { root, rootMargin: '80px 0px' },
        )
      }
    }
    for (const img of root.querySelectorAll('img[data-media]')) {
      if (root.id === 'matchesList' && thumbnails) thumbnails.observe(img)
      else load(img)
    }
  }
}
