/** The email address, stored so that programs collecting addresses do not find it in the page, the scripts or the repository. */
export const address = () => atob('bW9jLmtvb2x0dW9Abml0eWV6YWRyYQ==').split('').reverse().join('');

/** Swaps every "Show email address" button inside an element for a real link. */
export function reveal(root: ParentNode) {
  for (const button of root.querySelectorAll<HTMLButtonElement>('button[data-address]')) {
    const link = document.createElement('a');
    link.href = `mailto:${address()}`;
    link.textContent = address();
    link.className = 'address';
    button.replaceWith(link);
  }
}
