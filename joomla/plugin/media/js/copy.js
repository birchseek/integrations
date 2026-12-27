/**
 * @copyright  (C) 2026 BirchSeek <https://birchseek.com>
 * @license    GNU General Public License version 2 or later; see LICENSE.txt
 */
document.addEventListener('click', async ({ target }) => {
  const button = target.closest('[data-birchseek-copy]');
  if (!button) {
    return;
  }

  const input = document.getElementById(button.dataset.birchseekCopy);
  input.select();
  await navigator.clipboard.writeText(input.value);
  button.textContent = button.dataset.copied;
});
