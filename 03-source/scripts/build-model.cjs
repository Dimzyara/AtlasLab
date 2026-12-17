const {stripTypeScriptTypes}=require('node:module');const fs=require('node:fs');const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/domain.ts'),'utf8');
const result=stripTypeScriptTypes(src).replace(/^export (const|function)/gm,'$1')+'\nmodule.exports={validate,demo,saveScenario,PROJECT_LIMIT_MIB,PROJECT_MAX_BYTES};\n';
fs.writeFileSync(path.join(__dirname,'../electron/model.cjs'),result);
