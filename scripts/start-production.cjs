process.env.NODE_ENV = 'production';
if (process.argv[2] === 'api') require('../dist/main.js');
else if (process.argv[2] === 'worker') require('../dist/worker.js');
else throw new Error('Choose api or worker');
