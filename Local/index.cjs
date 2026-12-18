'use strict';
const path = require('node:path');
require('./desktop.cjs')(path.resolve(__dirname, '..', 'SunderData'), 7777);
