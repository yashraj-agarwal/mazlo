import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { extractTextMessage, verifyMetaSignature } from './domain.js';

test('WhatsApp signature validates the exact raw payload', () => {
  const secret='test-app-secret', raw=Buffer.from('{"object":"whatsapp_business_account"}');
  const signature=`sha256=${createHmac('sha256',secret).update(raw).digest('hex')}`;
  assert.equal(verifyMetaSignature(raw,signature,secret),true);
  assert.equal(verifyMetaSignature(Buffer.from(raw.toString()+' '),signature,secret),false);
  assert.equal(verifyMetaSignature(raw,signature,'different-secret'),false);
  assert.equal(verifyMetaSignature(raw,'',secret),false);
});

test('inbound text extraction supports text and readable non-text fallbacks', () => {
  assert.equal(extractTextMessage({type:'text',text:{body:'Hello'}}),'Hello');
  assert.equal(extractTextMessage({type:'image'}),'[image]');
  assert.equal(extractTextMessage({type:'text',text:{body:'x'.repeat(6000)}}).length,5000);
});
