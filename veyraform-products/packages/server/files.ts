import { randomUUID } from 'node:crypto';
import { mkdir,readFile,writeFile,unlink } from 'node:fs/promises';
import path from 'node:path';
import { S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand } from '@aws-sdk/client-s3';
import { AppError } from './contracts.js';
const directory=path.resolve(process.env.UPLOAD_PATH || '.data/uploads');
const s3=process.env.S3_BUCKET ? new S3Client({region:process.env.S3_REGION||'us-east-1',endpoint:process.env.S3_ENDPOINT,forcePathStyle:!!process.env.S3_ENDPOINT}) : null;
export function validateFile(file: Express.Multer.File) {
  const b=file.buffer;
  const types: Record<string,boolean>={
    'application/pdf':b.subarray(0,5).toString()==='%PDF-',
    'image/png':b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),
    'image/jpeg':b[0]===255 && b[1]===216 && b[2]===255,
    'text/plain':!b.includes(0)
  };
  if(!file.size || !types[file.mimetype]) throw new AppError(400,'Upload a valid PDF, PNG, JPEG or plain text file (up to 10 MB).');
}
export async function storeFile(file: Express.Multer.File) {
  validateFile(file); const key=randomUUID();
  if(s3) await s3.send(new PutObjectCommand({Bucket:process.env.S3_BUCKET,Key:key,Body:file.buffer,ContentType:file.mimetype}));
  else { await mkdir(directory,{recursive:true}); await writeFile(path.join(directory,key),file.buffer,{flag:'wx'}); }
  return key;
}
export async function loadFile(key: string) {
  if(s3) { const r=await s3.send(new GetObjectCommand({Bucket:process.env.S3_BUCKET,Key:key})); return Buffer.from(await r.Body!.transformToByteArray()); }
  return readFile(path.join(directory,key));
}
export async function removeFile(key: string) { if(s3) await s3.send(new DeleteObjectCommand({Bucket:process.env.S3_BUCKET,Key:key})); else await unlink(path.join(directory,key)).catch(()=>{}); }
