import test from "node:test";
import assert from "node:assert/strict";
import { PterosaurScene } from "../js/scenes/pterosaurScene.js";
import { TurtleScene } from "../js/scenes/turtleScene.js";
import { EggScene } from "../js/scenes/eggScene.js";
import { ChickenScene } from "../js/scenes/chickenScene.js";
import { CapybaraScene } from "../js/scenes/capybaraScene.js";
import { SnakeScene } from "../js/scenes/snakeScene.js";
import { TeabagScene } from "../js/scenes/teabagScene.js";
import { LampScene } from "../js/scenes/lampScene.js";

for (const [Scene, min, max, lean, wide] of [
  [PterosaurScene, .70, 1.38, .78, 1.34],
  [TurtleScene, .70, 1.38, .78, 1.34],
  [EggScene, .72, 1.35, .78, 1.32],
  [ChickenScene, .72, 1.35, .78, 1.32],
  [CapybaraScene, .70, 1.38, .78, 1.34],
  [SnakeScene, .65, 1.45, .72, 1.42],
  [TeabagScene, .72, 1.32, .78, 1.30],
  [LampScene, .72, 1.32, .78, 1.30],
]) {
  test(Scene.name + " maps both sliders independently through neutral and half steps", () => {
    const scene = Object.create(Scene.prototype);
    if (Scene === SnakeScene) scene.snake = {};
    const body = scene.snake ?? scene;
    for (const axis of ["scale", "plump"]) {
      let last = 0;
      for (let step = 0; step <= 10; step += .5) {
        const levels = { scale: 5, plump: 5, [axis]: step };
        scene.setSizeParams(levels.scale, levels.plump);
        assert.deepEqual(scene.getSizeParams(), levels);
        const size = body.sizeScale ?? body.scale;
        const width = body.plumpScale ?? body.plump;
        const value = axis === "scale" ? size : width;
        assert.equal(axis === "scale" ? width : size, 1);
        assert.ok(value > last);
        if (step === 0) assert.equal(value, axis === "scale" ? min : lean);
        if (step === 5) assert.equal(value, 1);
        if (step === 10) assert.equal(value, axis === "scale" ? max : wide);
        last = value;
      }
    }
  });
}

test("small screens keep the snake and tea bag in bounds without merging high levels", () => {
  const snake = Object.assign(Object.create(SnakeScene.prototype), { snake: {}, sprites: { idle: {} } });
  const tea = Object.create(TeabagScene.prototype);
  for (const [w,h] of [[300,225], [366,274], [844,390], [1158,724]]) {
    let lastHeight = 0, lastWidth = 0;
    for (let i = 0; i <= 10; i++) {
      snake.setSizeParams(i, 10);
      tea.setSizeParams(10, i);
      const { baseH } = snake._getMetrics(w, h);
      const { teabagW, innerRight, innerLeft } = tea.getCupLayout(w, h);
      assert.ok(baseH > lastHeight && baseH <= h * .70);
      assert.ok(teabagW > lastWidth && teabagW <= innerRight - innerLeft);
      lastHeight = baseH;
      lastWidth = teabagW;
    }
  }
});
