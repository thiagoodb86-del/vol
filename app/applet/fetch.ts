async function run() {
  try {
    const res = await fetch('https://voltim.com.br/');
    const text = await res.text();
    console.log(text.substring(0, 5000));
  } catch (e) {
    console.error(e);
  }
}
run();
