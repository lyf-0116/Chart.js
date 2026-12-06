describe('Chart.animator', function() {
  it('should fire onProgress for each draw', async function() {
    let done;
    const complete = new Promise((resolve) => {
      done = resolve;
    });
    let count = 0;
    let drawCount = 0;
    const progress = (animation) => {
      count++;
      expect(animation.numSteps).toEqual(250);
      expect(animation.currentStep <= 250).toBe(true);
    };
    acquireChart({
      type: 'bar',
      data: {
        datasets: [
          {data: [10, 5, 0, 25, 78, -10]}
        ],
        labels: ['tick1', 'tick2', 'tick3', 'tick4', 'tick5', 'tick6']
      },
      options: {
        animation: {
          duration: 250,
          onProgress: progress,
          onComplete: function() {
            expect(count).toEqual(drawCount);
            done();
          }
        }
      },
      plugins: [{
        afterDraw() {
          drawCount++;
        }
      }]
    }, {
      canvas: {
        height: 150,
        width: 250
      },
    });
    await complete;
  });

  it('should not fail when adding no items', function() {
    const chart = {};
    Chart.animator.add(chart, undefined);
    Chart.animator.add(chart, []);
    Chart.animator.start(chart);
    expect(Chart.animator.running(chart)).toBe(false);
  });

  it('should freeze and resume animations with the same timeline', function() {
    const animator = new Chart.animator.constructor();
    const chart = {draw: vi.fn()};
    const target = {value: 0};
    const progress = [];
    const anim = new Chart.Animation({duration: 100}, target, 'value', 100);

    animator.listen(chart, 'progress', event => progress.push(event.currentStep));
    animator.add(chart, [anim]);
    animator.start(chart);

    const start = animator._charts.get(chart).start;
    animator._update(start + 50);
    expect(target.value).toBeCloseTo(50);
    expect(chart.draw).toHaveBeenCalledTimes(1);
    expect(progress).toEqual([50]);

    animator.pause(chart, start + 50);
    const value = target.value;
    const draws = chart.draw.mock.calls.length;
    animator._update(start + 1000);
    expect(target.value).toBe(value);
    expect(chart.draw).toHaveBeenCalledTimes(draws);
    expect(progress).toEqual([50]);

    animator.resume(chart, start + 1000);
    animator._update(start + 1010);
    expect(target.value).toBeCloseTo(60);
    expect(chart.draw).toHaveBeenCalledTimes(draws + 1);
    expect(progress).toEqual([50, 60]);

    animator.remove(chart);
  });

  it('should start animations added while paused with their own duration', function() {
    const animator = new Chart.animator.constructor();
    const chart = {draw: vi.fn()};
    const existing = {value: 0};
    const added = {value: 0};
    const existingAnim = new Chart.Animation({duration: 100}, existing, 'value', 100);

    animator.add(chart, [existingAnim]);
    animator.start(chart);

    const start = animator._charts.get(chart).start;
    animator._update(start + 50);
    expect(existing.value).toBeCloseTo(50);

    animator.pause(chart, start + 50);
    const addedAnim = new Chart.Animation({duration: 100}, added, 'value', 100);
    animator.add(chart, [addedAnim]);
    expect(Math.abs(addedAnim._start - start - 50)).toBeLessThanOrEqual(1);

    animator.resume(chart, start + 550);
    animator._update(start + 560);
    expect(existing.value).toBeCloseTo(60);
    expect(added.value).toBeCloseTo(10);

    animator._update(start + 640);
    expect(existing.value).toBe(100);
    expect(added.value).toBeCloseTo(90);

    animator.remove(chart);
  });
});
