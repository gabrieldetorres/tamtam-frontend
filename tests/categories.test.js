import test from 'node:test';
import assert from 'node:assert/strict';
import { allCategories, groupByCategory } from '../business/categories.js';

test('allCategories collects unique categories from ingredients case-insensitively', () => {
    const items = [
        { id: '1', item: 'Sprite', category: 'Drinks' },
        { id: '2', item: 'Coke', category: 'drinks' },
        { id: '3', item: 'Matcha Powder', category: 'Powder' },
        { id: '4', item: 'Ice', category: null },
    ];

    assert.deepEqual(allCategories(items), ['Drinks', 'Powder']);
});

test('groupByCategory groups ingredients into cards and keeps uncategorized items accessible', () => {
    const items = [
        { id: '1', item: 'Sprite', category: 'Drinks' },
        { id: '2', item: 'Coke', category: 'Drinks' },
        { id: '3', item: 'Matcha Powder', category: 'Powder' },
        { id: '4', item: 'Legacy Sugar', category: null },
    ];

    const groups = groupByCategory(items);

    assert.equal(groups.length, 3);
    assert.equal(groups[0].name, 'Drinks');
    assert.equal(groups[0].items.length, 2);
    assert.equal(groups[1].name, 'Powder');
    assert.equal(groups[1].items.length, 1);
    assert.equal(groups[2].name, 'Uncategorized');
    assert.equal(groups[2].uncategorized, true);
    assert.equal(groups[2].items.length, 1);
});
