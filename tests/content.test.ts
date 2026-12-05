import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import portfolio from '../src/lib/portfolio.json';

test('every project has short, complete copy and images that exist', () => {
  for (const project of portfolio.projects) {
    for (const field of ['title', 'summary', 'challenge', 'outcome'] as const) assert.ok(project[field].trim(), `${project.id}.${field}`);
    assert.ok(project.summary.split(' ').length <= 20, `${project.id} summary stays short`);
    assert.ok(project.points.length > 0 && project.points.length <= 3, `${project.id} has at most 3 points`);
    for (const image of project.gallery) {
      assert.ok(image.alt.trim(), `${image.src} has alt text`);
      assert.ok(existsSync(`public/${image.src}`), `${image.src} exists`);
    }
  }
});

test('experience entries stay concise', () => {
  for (const job of portfolio.experience) assert.ok(job.highlights.length <= 3, `${job.role} has at most 3 highlights`);
});
