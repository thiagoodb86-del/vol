import https from 'https';

https.get('https://voltim.com.br/', {
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
  }
}, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    const matches = data.match(/src="([^"]*logo[^"]*)"/gi);
    if (matches) {
      console.log('LOGO_URLS:', matches);
    } else {
      console.log('Logo not found');
    }
  });
}).on('error', err => console.error(err));
