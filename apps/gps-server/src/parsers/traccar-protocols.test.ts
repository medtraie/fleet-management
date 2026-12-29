import assert from 'node:assert/strict';
import {
  GalileoSkyParser,
  EelinkParser,
  TopflytechParser,
  CalAmpParser,
} from './traccar-binary.parsers';
import {
  WialonIpsParser,
  AtrackParser,
  GosafeParser,
  StartekParser,
  FifotrackParser,
  TotemParser,
} from './traccar-ascii.parsers';

// 1. WialonIPS (login + multi-sensor #D#)
const wialon = new WialonIpsParser();
const wLogin = Buffer.from('#L#2.0;861234567890123;NA;0000\r\n');
assert.equal(wialon.detect(wLogin), true);
assert.equal(wialon.buildAck(wLogin)?.toString('ascii'), '#AL#1\r\n');
wialon.parse(wLogin);
const wData = Buffer.from('#D#291226;120000;3334.3800;N;00735.3880;W;48;120;10;12;0.8;3;0;;ABCD1234;lls1:1:65,temp1:2:-18.5,rpm:1:1850\r\n');
const wRes = wialon.parse(wData);
assert.equal(wRes.length, 1);
assert.equal(wRes[0].imei, '861234567890123');
assert.equal(wRes[0].attributes?.temp1_c, -18.5);
assert.equal(wRes[0].attributes?.obd_rpm, 1850);
assert.equal(wRes[0].attributes?.driver_rfid, 'ABCD1234');

// 2. GalileoSky binary TLV (IMEI + coords + speed + CAN fuel + temp + iButton)
const gs = new GalileoSkyParser();
const body = Buffer.alloc(1 + 15 + 1 + 9 + 1 + 4 + 1 + 1 + 1 + 1 + 2);
let o = 0;
body[o++] = 0x03;
body.write('861234567890124', o, 'ascii');
o += 15;
body[o++] = 0x30;
body[o++] = 10;
body.writeInt32LE(33573100, o); o += 4;
body.writeInt32LE(-7589800, o); o += 4;
body[o++] = 0x33;
body.writeUInt16LE(520, o); o += 2;
body.writeUInt16LE(900, o); o += 2;
body[o++] = 0x43;
body.writeInt8(-4, o++);
body[o++] = 0xc0;
body[o++] = 150; // 60% fuel
const gsPkt = Buffer.alloc(3 + o + 2);
gsPkt[0] = 0x01;
gsPkt.writeUInt16LE(o, 1);
body.copy(gsPkt, 3, 0, o);
assert.equal(gs.detect(gsPkt), true);
const gsRes = gs.parse(gsPkt);
assert.equal(gsRes.length, 1);
assert.equal(gsRes[0].attributes?.temp1_c, -4);
assert.equal(gsRes[0].attributes?.fuel_pct, 60);

// 3. Eelink binary 0x67 0x67
const eelink = new EelinkParser();
const eLogin = Buffer.concat([Buffer.from([0x67, 0x67, 0x01, 0x00, 0x0a, 0x00, 0x01]), Buffer.from('0861234567890125', 'hex')]);
assert.equal(eelink.detect(eLogin), true);
eelink.parse(eLogin);
const eGps = Buffer.alloc(29);
eGps[0] = 0x67; eGps[1] = 0x67; eGps[2] = 0x12; eGps.writeUInt16BE(24, 3); eGps.writeUInt16BE(2, 5);
eGps.writeUInt32BE(1798500000, 7);
eGps.writeInt32BE(Math.round(33.5731 * 1_800_000), 11);
eGps.writeInt32BE(Math.round(-7.5898 * 1_800_000), 15);
eGps[19] = 42; eGps.writeUInt16BE(180, 20); eGps.writeUInt16BE(2, 23); eGps.writeInt16BE(-185, 27);
const eRes = eelink.parse(eGps);
assert.equal(eRes.length, 1);
assert.equal(eRes[0].attributes?.temp1_c, -18.5);

// 4. Topflytech binary 0x25 0x25
const tf = new TopflytechParser();
const tfPkt = Buffer.alloc(43);
tfPkt[0] = 0x25; tfPkt[1] = 0x25; tfPkt[2] = 0x02;
Buffer.from('0861234567890126', 'hex').copy(tfPkt, 7);
tfPkt[15] = 1; tfPkt[16] = 92;
tfPkt.writeFloatBE(-7.5898, 25); tfPkt.writeFloatBE(33.5731, 29);
tfPkt.writeUInt16BE(615, 33); tfPkt.writeUInt16BE(45, 35);
assert.equal(tf.detect(tfPkt), true);
const tfRes = tf.parse(tfPkt);
assert.equal(tfRes.length, 1);
assert.equal(tfRes[0].attributes?.battery_pct, 92);

// 5. CalAmp binary 0x83
const ca = new CalAmpParser();
const caPkt = Buffer.alloc(44);
caPkt[0] = 0x83; caPkt[1] = 0x05;
Buffer.from('1234567890', 'hex').copy(caPkt, 2);
caPkt.writeUInt32BE(1798500000, 12);
caPkt.writeInt32BE(335731000, 20);
caPkt.writeInt32BE(-75898000, 24);
caPkt.writeUInt32BE(1500, 32);
caPkt.writeUInt16BE(110, 36);
assert.equal(ca.detect(caPkt), true);
assert.equal(ca.parse(caPkt).length, 1);

// 6. Atrack @P
const at = new AtrackParser();
const atPkt = Buffer.from('@P,0000,80,1,861234567890127,1798500000,1798500000,1798500000,-7589800,33573100,130,2,1250,1,1,55,0,13800');
assert.equal(at.detect(atPkt), true);
assert.equal(at.parse(atPkt)[0].speed, 55);

// 7. Gosafe *GS
const go = new GosafeParser();
const goPkt = Buffer.from('*GS06,861234567890128,120000,GPS:120000;A;N33.5731;W7.5898;40;90;10,IGN:1#');
assert.equal(go.detect(goPkt), true);
assert.equal(go.parse(goPkt)[0].ignition, true);

// 8. Startek &&
const st = new StartekParser();
const stPkt = Buffer.from('&&A99,861234567890129,000,01,261229120000,A,33.5731,-7.5898,11,0.9,62,210,15,45000');
assert.equal(st.detect(stPkt), true);
assert.equal(st.parse(stPkt)[0].speed, 62);

// 9. Fifotrack $$ A00
const ff = new FifotrackParser();
const ffPkt = Buffer.from('$$98,861234567890130,A00,00,261229120000,A,33.5731,-7.5898,48,140,12,22000');
assert.equal(ff.detect(ffPkt), true);
assert.equal(ff.parse(ffPkt)[0].speed, 48);

// 10. Totem $$|AA|
const tt = new TotemParser();
const ttPkt = Buffer.from('$$00A0861234567890131|AA|3334.3800,N,00735.3880,W,25.0,120|0000|0000');
assert.equal(tt.detect(ttPkt), true);
assert.equal(tt.parse(ttPkt).length, 1);

console.log('✅ All 10 new Traccar protocol parsers + multi-sensor normalizer tests passed!');
