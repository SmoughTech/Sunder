// Shared pigments for local architecture, roof tiles, gatehouses and mosaics.
// Distinguish the fortified settlements without changing team/ownership flags.
const Districts=(()=>{
  const palette=(id,stone,trim,roof,wood,cloth,metal)=>Object.freeze({id,stone,trim,roof,wood,cloth,metal});
  return Object.freeze({
    town:palette('town',0xb29a7c,0xe7c18a,0xa44e31,0x704427,0xa03a25,0xc2954c),
    nw:  palette('nw',  0x68667a,0xb7bdc9,0x394364,0x493636,0x463566,0x9da9c0),
    se:  palette('se',  0x9e9787,0xede1bc,0x32746f,0x68482c,0x247878,0xbd8850),
    c:   palette('c',   0xc8bca0,0xf1dfb4,0x36528a,0x65452b,0x2d4995,0xe3aa4c),
    ne:  palette('ne',  0x625558,0xb48a71,0x482f32,0x4a3025,0xb22f20,0xb06739),
    wm:  palette('wm',  0x99886e,0xdac187,0x406144,0x694528,0x32583f,0xad864c),
    ws:  palette('ws',  0xcb975c,0xf0d29c,0xb55f37,0x6b3c28,0x983f34,0xdfae51),
    isle:palette('isle',0xc4c0af,0xece1bf,0x3e847f,0x594035,0x307492,0xb58050)
  });
})();
