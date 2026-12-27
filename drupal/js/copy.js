/**
 * @file
 * Copies the endpoint URL.
 */

((Drupal, once) => {
  Drupal.behaviors.birchseekCopy = {
    attach(context) {
      once('birchseek-copy', '[data-birchseek-endpoint]', context).forEach(
        (input) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'button button--small';
          button.textContent = Drupal.t('Copy');
          button.addEventListener('click', () => {
            input.select();
            navigator.clipboard.writeText(input.value).then(() => {
              button.textContent = Drupal.t('Copied');
            });
          });
          input.after(' ', button);
        },
      );
    },
  };
})(Drupal, once);
