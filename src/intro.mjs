// This example is independent of the account, workout library and saved log.
export function createIntro({ show, privacy }) {
  const intro = document.querySelector('#intro')
  const entry = document.querySelector('#entry')
  const back = document.querySelector('#back-intro')
  const sample = document.querySelector('#example')
  const check = document.querySelector('#last-check')
  const recall = document.querySelector('#recall')
  const button = document.querySelector('#try-set')
  let trigger
  function overview() {
    entry.hidden = true
    intro.hidden = false
    document.querySelector('#access').replaceChildren()
    document.title = 'OnRepeat · Private workout tracker'
    if (trigger) {
      trigger.focus()
      trigger = null
    }
  }
  function form(canGoBack) {
    intro.hidden = true
    entry.hidden = false
    back.hidden = !canGoBack
    window.scrollTo(0, 0)
  }
  for (const action of intro.querySelectorAll('[data-access]')) {
    action.onclick = () => {
      trigger = action
      show(action.dataset.access)
    }
  }
  back.onclick = overview
  document.querySelector('#intro-privacy').onclick = privacy
  const initialLabel = button.innerHTML
  const previous = recall.innerHTML
  button.onclick = () => {
    const finished = sample.classList.toggle('finished')
    check.setAttribute('aria-label', finished ? 'Complete' : 'Pending')
    recall.innerHTML = finished ? 'Next time you’ll see <b>22 kg × 8 reps</b> per hand' : previous
    button.innerHTML = finished
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5v6h6M3 11a9 9 0 1 1 2 7"/></svg> Reset example'
      : initialLabel
  }
  return { overview, form }
}
