// SPDX-License-Identifier: GPL-3.0-only
import {createRelay} from './relay';
async function main(){
const relay=await createRelay({host:process.env.FINAL_COPY_HOST??'127.0.0.1',port:Number(process.env.FINAL_COPY_PORT??4318),serverKey:process.env.FINAL_COPY_SERVER_KEY,allowRemote:process.env.FINAL_COPY_ALLOW_REMOTE==='1'});
console.log(`Final Copy collaboration listening at ${relay.url}`);
console.log('Rooms live in memory. Writers retain local recovery and can save FDX copies.');
const stop=async()=>{await relay.close();process.exit(0);};
process.on('SIGINT',stop);process.on('SIGTERM',stop);

}
void main().catch(error=>{console.error(error.message);process.exitCode=1;});
