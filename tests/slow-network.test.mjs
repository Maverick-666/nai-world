import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weakNetwork } from '../js/imgLoader.js';

test('慢速直连优先轻量图，缓存命中与微小文件不作带宽依据', () => {
  const slow = { transferSize: 45000, responseEnd: 900, responseStart: 500 };
  assert.equal(weakNetwork({downlink:1}, []), true);
  assert.equal(weakNetwork({saveData:true}, []), true);
  assert.equal(weakNetwork({effectiveType:'3g'}, []), true);
  assert.equal(weakNetwork({downlink:10}, [slow]), true);
  assert.equal(weakNetwork(undefined, [slow]), true);
  assert.equal(weakNetwork({downlink:10}, [{...slow,transferSize:0}]), false);
  assert.equal(weakNetwork(undefined, [{...slow,transferSize:800}]), false);
  assert.equal(weakNetwork({downlink:10}, [{...slow,responseEnd:530}]), false);
});
