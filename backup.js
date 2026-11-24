import {validate} from './journal.js';
const enc=new TextEncoder(),dec=new TextDecoder();
const to64=bytes=>{let binary='';for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(binary)};
const from64=str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0));
async function keyFor(password,salt){
  const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function encryptBook(book,password){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await keyFor(password,salt);
  const output=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(book)));
  return new Blob([JSON.stringify({format:'form-encrypted-1',salt:to64(salt),iv:to64(iv),data:to64(new Uint8Array(output))})],{type:'application/json'});
}
export async function decryptBook(file,password){
  if(!file||file.size>20*1024*1024)throw Error('Choose a Form backup smaller than 20 MB.');
  try{
    const data=JSON.parse(await file.text());
    if(data.format!=='form-encrypted-1')throw Error();
    const salt=from64(data.salt),iv=from64(data.iv);
    if(salt.length!==16||iv.length!==12)throw Error();
    const key=await keyFor(password,salt);
    const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,from64(data.data));
    return validate(JSON.parse(dec.decode(clear)));
  }catch{throw Error('Could not unlock this backup. Check the file and passphrase.')}
}
