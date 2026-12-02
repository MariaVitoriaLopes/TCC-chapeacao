// Aplica o tema antes do primeiro paint para evitar flash de cor.
// Arquivo externo (em vez de <script> inline) para conviver com a CSP.
;(function () {
  try {
    var stored = localStorage.getItem('chapeacao-theme')
    var mode = stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'dark'
    var dark = mode === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : mode === 'dark'
    var root = document.documentElement
    root.classList.toggle('dark', dark)
    root.dataset.theme = dark ? 'dark' : 'light'
    root.style.colorScheme = dark ? 'dark' : 'light'
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', dark ? '#141416' : '#f0f0f1')
  } catch (error) {
    document.documentElement.classList.add('dark')
  }
})()
