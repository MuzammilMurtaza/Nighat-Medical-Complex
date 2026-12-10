require('./config/environment');
const { connectDB } = require('./config/database');
const app = require('./app');
const { initFollowUpScheduler } = require('./services/leadFollowUpService');

if (process.env.NODE_ENV === 'production' &&
    ((process.env.JWT_SECRET || '').length < 32 || !process.env.MONGODB_URI)) {
    throw new Error('Production requires MONGODB_URI and a high-entropy JWT_SECRET of at least 32 characters.');
}
connectDB();
const stopScheduler = initFollowUpScheduler();
const port = process.env.PORT || 5000;
const server = app.listen(port, process.env.NMC_HOST || '127.0.0.1', () => console.log('Clinic server listening on port', port));
let stopping = false;
function shutdown() {
    if (stopping) return;
    stopping = true;
    stopScheduler();
    const force = setTimeout(() => {
        server.closeAllConnections();
        process.exit(1);
    },10000).unref();
    server.close(async () => {
        try {
            await require('./config/database').disconnectDB();
        } finally {
            clearTimeout(force);
        }
    });
}
process.on('SIGINT',shutdown);
process.on('SIGTERM',shutdown);
module.exports = app;
