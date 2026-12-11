require('../config/environment');
const fs = require('node:fs/promises');
const path = require('node:path');
const mongoose = require('mongoose');
const Report = require('../models/Report');
const {getMongoOptions} = require('../config/environment');
const {storeReport,unlinkReport} = require('../services/reportStorage');

async function main() {
    if (!process.env.NMC_LEGACY_REPORT_DIR) throw new Error('Set NMC_LEGACY_REPORT_DIR to the backed-up report directory.');
    const root = await fs.realpath(process.env.NMC_LEGACY_REPORT_DIR);
    const {uri,options} = getMongoOptions();
    await mongoose.connect(uri,options);
    const apply = process.argv.includes('--apply');
    const summary={apply,ready:0,migrated:0,unavailable:0};
    for await (const report of Report.find({gridFsId:null}).cursor()) {
        let bytes;
        try {
            const file = await fs.realpath(path.join(root,path.basename(report.storedFileName)));
            const relative = path.relative(root,file);
            if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error();
            const stat = await fs.stat(file);
            if (!stat.isFile() || stat.size !== report.fileSize || stat.size > 10*1024*1024) throw new Error();
            if (apply) bytes=await fs.readFile(file);
        } catch {
            summary.unavailable++;
            continue;
        }
        summary.ready++;
        if (!apply) continue;
        const id=await storeReport(bytes,report.reportId);
        try {
            const result=await Report.updateOne({_id:report._id,gridFsId:null},{$set:{gridFsId:id}});
            if (result.modifiedCount) summary.migrated++;
            else await unlinkReport(id);
        } catch (error) {
            // A network failure may conceal a successful metadata update. Keep the file for reconciliation.
            throw error;
        }
    }
    console.log(JSON.stringify(summary));
    if (summary.unavailable) process.exitCode=1;
}
main().catch(error=>{console.error('Report migration stopped:',error.name);process.exitCode=1;})
    .finally(()=>mongoose.disconnect());
