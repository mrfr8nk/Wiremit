const { createServer } = require('./app');
const repo = require('./repo');

const port = process.env.PORT || 3000;
createServer(repo).listen(port, () => console.log(`Transfers service listening on port ${port}`));
