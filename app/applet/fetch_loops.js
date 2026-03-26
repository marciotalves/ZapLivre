fetch('https://loops.video/')
  .then(res => res.text())
  .then(text => console.log(text))
  .catch(err => console.error(err));
