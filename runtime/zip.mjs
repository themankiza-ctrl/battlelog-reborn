import { deflateRawSync } from 'node:zlib';
const table=Array.from({length:256},(_,n)=>{let c=n;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc32(buffer){let c=0xffffffff;for(const b of buffer)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
// Small, dependency-free ZIP writer for the personalized Windows/bridge downloads.
export function makeZip(entries) {
  const locals=[],central=[];let offset=0;
  for(const [filename,value] of entries){
    if(filename.startsWith('/')||filename.split('/').includes('..'))throw new Error('Invalid ZIP filename');
    const name=Buffer.from(filename),body=Buffer.isBuffer(value)?value:Buffer.from(value),compressed=deflateRawSync(body);
    const crc=crc32(body),header=Buffer.alloc(30),dir=Buffer.alloc(46);
    header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt16LE(0x800,6);header.writeUInt16LE(8,8);header.writeUInt16LE(33,12);header.writeUInt32LE(crc,14);header.writeUInt32LE(compressed.length,18);header.writeUInt32LE(body.length,22);header.writeUInt16LE(name.length,26);
    dir.writeUInt32LE(0x02014b50);dir.writeUInt16LE(20,4);dir.writeUInt16LE(20,6);dir.writeUInt16LE(0x800,8);dir.writeUInt16LE(8,10);dir.writeUInt16LE(33,14);dir.writeUInt32LE(crc,16);dir.writeUInt32LE(compressed.length,20);dir.writeUInt32LE(body.length,24);dir.writeUInt16LE(name.length,28);dir.writeUInt32LE(offset,42);
    locals.push(header,name,compressed);central.push(dir,name);offset+=header.length+name.length+compressed.length;
  }
  const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...locals,directory,end]);
}
