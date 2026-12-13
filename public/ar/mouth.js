// Habbouk's talking mouth.
//
// The mouth shapes inside the model (MouthOpen, MouthOpen_v5, HBK_InnerJaw_tripo) are not
// usable for speech: one jumps to a dark blob, one bends the face. So they stay at zero, his
// closed smile stays as it is, and while he talks a cartoon mouth in his own style is drawn on
// a thin patch that hugs his face, under the smile line. The patch is a child of the Head bone,
// so it moves with every head turn of the clip.
//
// Same drawing as new-hobka/lipsync-habbouk/habbouk_lipsync.py (used in the reels), so the
// mouth looks the same in the videos and in the camera page. The opening per frame comes from
// assets/welcome.mouth.json, made by that tool's features() from welcome.mp3. If the voice
// file changes, make the json again (see README in lipsync-habbouk).

// Face patch, in the Head bone's space (metres; -Z is out of the face). Depths were measured
// by casting rays onto the head mesh at rest, then pushed 0.6 mm out of the skin.
const GRID = {
  x0: 0.054, x1: -0.054, y0: -0.002, y1: 0.052, nx: 36, ny: 18,
  z: '-1054,-1080,-1104,-1126,-1145,-1164,-1179,-1193,-1206,-1218,-1225,-1232,-1238,-1243,-1245,-1247,-1247,-1247,-1247,-1245,-1242,-1238,-1232,-1225,-1217,-1207,-1197,-1183,-1168,-1153,-1135,-1114,-1093,-1070,-1047,-1016,-986,-1085,-1107,-1127,-1146,-1162,-1178,-1194,-1207,-1218,-1229,-1237,-1244,-1249,-1253,-1256,-1258,-1258,-1258,-1258,-1255,-1252,-1249,-1244,-1237,-1229,-1220,-1211,-1197,-1183,-1168,-1153,-1136,-1117,-1097,-1074,-1051,-1027,-1109,-1127,-1144,-1160,-1176,-1192,-1208,-1219,-1229,-1239,-1248,-1255,-1260,-1264,-1268,-1269,-1269,-1269,-1268,-1265,-1262,-1259,-1255,-1248,-1240,-1233,-1224,-1212,-1197,-1183,-1168,-1153,-1137,-1119,-1100,-1081,-1060,-1125,-1142,-1158,-1174,-1190,-1204,-1217,-1229,-1240,-1250,-1260,-1266,-1271,-1276,-1278,-1279,-1279,-1279,-1279,-1276,-1272,-1269,-1266,-1259,-1252,-1244,-1236,-1226,-1212,-1197,-1183,-1168,-1153,-1137,-1121,-1103,-1085,-1140,-1156,-1172,-1187,-1200,-1214,-1227,-1238,-1249,-1260,-1271,-1278,-1285,-1290,-1291,-1292,-1293,-1293,-1293,-1290,-1288,-1286,-1282,-1275,-1268,-1261,-1250,-1241,-1226,-1212,-1197,-1183,-1168,-1153,-1138,-1124,-1110,-1154,-1169,-1183,-1196,-1209,-1222,-1235,-1250,-1261,-1272,-1283,-1293,-1300,-1304,-1308,-1312,-1313,-1313,-1313,-1311,-1308,-1306,-1301,-1293,-1286,-1276,-1265,-1254,-1241,-1226,-1212,-1197,-1181,-1166,-1154,-1141,-1127,-1165,-1177,-1189,-1201,-1214,-1228,-1242,-1257,-1272,-1286,-1297,-1308,-1316,-1323,-1328,-1332,-1333,-1333,-1333,-1331,-1328,-1325,-1319,-1311,-1302,-1291,-1280,-1268,-1254,-1238,-1222,-1207,-1192,-1179,-1165,-1153,-1142,-1174,-1185,-1196,-1207,-1217,-1232,-1248,-1264,-1279,-1293,-1308,-1323,-1333,-1341,-1347,-1352,-1353,-1353,-1353,-1351,-1348,-1344,-1336,-1327,-1317,-1306,-1293,-1279,-1264,-1248,-1232,-1215,-1200,-1187,-1176,-1164,-1152,-1176,-1187,-1198,-1208,-1219,-1233,-1249,-1267,-1285,-1305,-1321,-1333,-1343,-1351,-1356,-1359,-1361,-1361,-1361,-1361,-1359,-1356,-1350,-1343,-1331,-1319,-1305,-1289,-1273,-1255,-1237,-1220,-1206,-1193,-1182,-1171,-1161,-1183,-1190,-1199,-1210,-1221,-1235,-1253,-1271,-1290,-1305,-1321,-1333,-1350,-1369,-1384,-1391,-1395,-1395,-1395,-1393,-1371,-1356,-1350,-1343,-1331,-1322,-1311,-1295,-1276,-1259,-1241,-1224,-1210,-1196,-1187,-1180,-1170,-1191,-1198,-1202,-1210,-1221,-1235,-1253,-1271,-1316,-1348,-1369,-1383,-1395,-1403,-1411,-1416,-1418,-1420,-1420,-1420,-1418,-1412,-1400,-1388,-1369,-1322,-1311,-1295,-1278,-1259,-1241,-1224,-1210,-1196,-1190,-1182,-1176,-1202,-1208,-1212,-1218,-1244,-1277,-1301,-1322,-1343,-1360,-1374,-1387,-1398,-1405,-1413,-1416,-1418,-1420,-1420,-1420,-1418,-1414,-1408,-1401,-1391,-1379,-1359,-1331,-1278,-1259,-1241,-1224,-1210,-1197,-1193,-1188,-1184,-1215,-1221,-1233,-1250,-1269,-1287,-1307,-1328,-1345,-1361,-1375,-1388,-1399,-1407,-1414,-1418,-1418,-1420,-1420,-1420,-1418,-1414,-1408,-1401,-1391,-1379,-1365,-1349,-1329,-1296,-1240,-1222,-1210,-1198,-1196,-1195,-1193,-1228,-1235,-1247,-1261,-1277,-1292,-1312,-1329,-1345,-1361,-1376,-1390,-1401,-1409,-1415,-1420,-1420,-1420,-1420,-1419,-1416,-1414,-1408,-1401,-1391,-1379,-1365,-1349,-1329,-1309,-1286,-1249,-1208,-1205,-1205,-1204,-1202,-1241,-1248,-1259,-1270,-1285,-1299,-1313,-1330,-1345,-1361,-1376,-1391,-1402,-1410,-1417,-1421,-1423,-1423,-1423,-1422,-1419,-1413,-1408,-1400,-1390,-1379,-1365,-1349,-1329,-1309,-1289,-1269,-1245,-1224,-1220,-1215,-1210,-1248,-1255,-1264,-1275,-1289,-1301,-1314,-1330,-1345,-1361,-1376,-1391,-1404,-1417,-1426,-1431,-1436,-1436,-1436,-1430,-1427,-1417,-1408,-1398,-1388,-1377,-1364,-1348,-1329,-1309,-1289,-1273,-1255,-1241,-1235,-1230,-1225,-1255,-1262,-1269,-1279,-1292,-1303,-1314,-1330,-1345,-1361,-1378,-1395,-1414,-1417,-1426,-1431,-1436,-1436,-1444,-1444,-1444,-1427,-1412,-1397,-1386,-1375,-1362,-1346,-1329,-1309,-1293,-1277,-1263,-1253,-1246,-1240,-1234,-1261,-1268,-1276,-1283,-1293,-1303,-1314,-1330,-1345,-1361,-1381,-1395,-1414,-1417,-1426,-1431,-1436,-1436,-1444,-1444,-1444,-1437,-1422,-1397,-1384,-1371,-1356,-1342,-1328,-1309,-1293,-1279,-1270,-1260,-1254,-1248,-1242,-1261,-1268,-1276,-1283,-1293,-1303,-1314,-1330,-1345,-1361,-1381,-1395,-1414,-1414,-1414,-1431,-1436,-1436,-1444,-1444,-1444,-1437,-1422,-1397,-1382,-1366,-1351,-1337,-1323,-1309,-1293,-1279,-1270,-1260,-1254,-1248,-1242',
};

// His smile line in the same space: corners at x = 0.0452 and -0.0432, fitted through 5 points.
const CORNER_A = 0.0452, CORNER_B = -0.0432;
const lip = (x) => 3.17981 * x * x - 0.066054 * x + 0.031079;

// Same colours as the reels tool.
const INNER = 'rgb(70,16,30)', INNER_DEEP = 'rgb(48,9,20)', TONGUE = 'rgb(196,86,104)', TEETH = 'rgb(246,238,232)';

const CW = 512, CH = 256;   // texture size: the patch is 10.8 × 5.4 cm

export function createMouth(THREE, model) {
  const head = model.getObjectByName('Head');
  if (!head) return null;

  // ---- patch geometry
  const zs = GRID.z.split(',').map((v) => Number(v) / 10000);
  const nx = GRID.nx, ny = GRID.ny, pos = [], uv = [], idx = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / ny;
      pos.push(GRID.x0 + (GRID.x1 - GRID.x0) * u, GRID.y0 + (GRID.y1 - GRID.y0) * v, zs[j * (nx + 1) + i]);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  // ---- texture
  const canvas = document.createElement('canvas');
  canvas.width = CW; canvas.height = CH;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const mat = new THREE.MeshStandardMaterial({
    map: tex, transparent: true, depthWrite: false, roughness: 0.75, metalness: 0,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'HabboukTalkingMouth';
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  mesh.visible = false;
  head.add(mesh);

  // patch space (metres) -> canvas pixels
  const sx = CW / (GRID.x1 - GRID.x0), sy = CH / (GRID.y1 - GRID.y0);
  const P = (x, y) => [(x - GRID.x0) * sx, CH - (y - GRID.y0) * sy];
  const M = Math.abs(sx);               // pixels per metre
  const cx = (CORNER_A + CORNER_B) / 2, hw = (CORNER_A - CORNER_B) / 2;
  const k = (hw * M) / 150;             // the reels tool draws with a 150 px half-width
  const N = 44;

  function line(pts) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => { const [px, py] = P(x, y); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
  }

  // o: opening 0..1, wd: 0 round (o, u) .. 1 wide (ee)
  function draw(o, wd) {
    ctx.clearRect(0, 0, CW, CH);
    if (o < 0.04) return false;
    const ow = hw * (0.62 + 0.28 * wd + 0.1 * (1 - o));
    const Hm = 2 * hw * (0.25 + 0.07 * (1 - wd)) * o;
    const Hu = 2 * hw * 0.035 * o;
    const up = [], lo = [], sh = [], hl = [], s = [];
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), x = cx - ow + 2 * ow * u, w = Math.pow(Math.sin(Math.PI * u), 0.9), L = lip(x);
      s.push(w);
      up.push([x, L + Hu * w]);
      lo.push([x, L - Hm * w]);
      hl.push([x, L - Hm * w - (2.2 / 150) * hw - 0.06 * Hm]);
      sh.push([x, L - Hm * w - (5 / 150) * hw - 0.12 * Hm]);
    }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    // soft shadow under the lower lip, and the lit edge of the lower lip
    line(sh); ctx.strokeStyle = 'rgba(150,80,70,0.20)'; ctx.lineWidth = 2.6 * k * 1.6; ctx.stroke();
    line(hl); ctx.strokeStyle = 'rgba(255,214,205,0.40)'; ctx.lineWidth = 2.2 * k * 1.4; ctx.stroke();

    // the opening
    const outline = up.concat(lo.slice().reverse());
    line(outline); ctx.closePath();
    const [, top] = P(cx, lip(cx) + Hu), [, bot] = P(cx, lip(cx) - Hm);
    const g = ctx.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0, INNER_DEEP); g.addColorStop(1, INNER);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(70,16,30,0.45)'; ctx.lineWidth = 1.6 * k; ctx.stroke();   // soft edge

    ctx.save();
    line(outline); ctx.closePath(); ctx.clip();
    const ym = lip(cx);
    if (o > 0.3) {                                   // tongue
      const tw = ow * 0.75, th = Hm * 0.55, ty = ym - Hm * 0.92;
      const [ex, ey] = P(cx, ty), rx = tw * M, ry = th * M * 0.8;
      ctx.beginPath(); ctx.ellipse(ex, ey - ry * 0.2, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = TONGUE; ctx.fill();
    }
    if (o > 0.45) {                                  // upper teeth
      const tt = Hm * 0.2;
      const band = up.concat(up.map(([x, y], i) => [x, y - tt * Math.sqrt(s[i])]).reverse());
      line(band); ctx.closePath(); ctx.fillStyle = TEETH; ctx.fill();
    }
    ctx.restore();

    // lip rims
    line(up); ctx.strokeStyle = 'rgba(110,34,40,0.80)'; ctx.lineWidth = 1.3 * k * 1.5; ctx.stroke();
    line(lo); ctx.strokeStyle = 'rgba(120,40,46,0.68)'; ctx.lineWidth = 1.2 * k * 1.5; ctx.stroke();
    return true;
  }

  let curO = -1, curW = -1;
  function set(o, wd) {
    o = Math.max(0, Math.min(1, o || 0)); wd = Math.max(0, Math.min(1, wd || 0));
    if (Math.abs(o - curO) < 0.008 && Math.abs(wd - curW) < 0.02) return;
    curO = o; curW = wd;
    mesh.visible = draw(o, wd);
    tex.needsUpdate = true;
  }

  return { mesh, set, close: () => set(0, 0) };
}

// Mouth track for a voice: { fps, open: [...], width: [...] } -> opening at time t (seconds).
export function mouthTrack(data) {
  if (!data || !data.open || !data.open.length) return null;
  const fps = data.fps || 30, O = data.open, W = data.width || [];
  return (t) => {
    const f = t * fps, i = Math.floor(f), a = f - i;
    if (i < 0 || i >= O.length - 1) return [0, 0.5];
    return [O[i] + (O[i + 1] - O[i]) * a, (W[i] ?? 0.5) + ((W[i + 1] ?? 0.5) - (W[i] ?? 0.5)) * a];
  };
}
