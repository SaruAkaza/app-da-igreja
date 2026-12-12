import test from 'node:test';
import assert from 'node:assert/strict';
import {validateFeedback} from '../server/worker.mjs';
const base={sessionId:'12345678-1234-4123-8123-123456789012',lessonId:'criacao',mode:'lesson',difficulty:'balanced',helpful:null,comment:'',website:'',score:4,total:4,durationSeconds:90};
test('accepts lesson, repeat and mixed review results',()=>{assert.equal(validateFeedback(base),null);assert.equal(validateFeedback({...base,mode:'repeat',helpful:'partly'}),null);assert.equal(validateFeedback({...base,mode:'review',lessonId:'revisao',total:5}),null);assert.equal(validateFeedback({...base,score:5,total:5}),null);});
test('rejects out of bounds scores, invalid modes, overlong text and honeypot',()=>{for(const patch of [{score:5},{score:-1},{score:NaN},{total:3},{durationSeconds:7201},{durationSeconds:-1},{comment:'x'.repeat(1001)},{helpful:'bad'},{difficulty:'bad'},{sessionId:'bad'},{lessonId:'bad'},{mode:'review'},{website:'bot.example'}])assert.ok(validateFeedback({...base,...patch}),JSON.stringify(patch));});
test('never accepts arrays or missing fields as feedback',()=>{for(const value of [null,[],{},'text',22])assert.ok(validateFeedback(value));});
