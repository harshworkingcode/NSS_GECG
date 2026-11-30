import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getActiveOrderedHeroSlides,
  getNextSlideIndex,
  getPrevSlideIndex,
  getVisibleCollaborators,
  getVisibleProfessorMessages,
  reorderListItem,
  resolveMerchandiseTab,
  OFFICIAL_GEC_GODDA_ADDRESS,
  OFFICIAL_GEC_GODDA_COORDS,
  resolveOfficialCampusAddress,
  resolveOfficialCampusCoords,
} from './homepage.ts';

describe('Homepage slider & CMS helpers', () => {
  it('filters inactive/unsafe hero slides and sorts by displayOrder', () => {
    const slides = getActiveOrderedHeroSlides([
      { id: 'b', imageUrl: '/assets/aistudio/image_b05f49e5.png', altText: 'Camp', displayOrder: 2, active: true },
      { id: 'x', imageUrl: 'javascript:alert(1)', altText: 'Bad', displayOrder: 0, active: true },
      { id: 'off', imageUrl: '/assets/aistudio/image_81869796.png', altText: 'Off', displayOrder: 1, active: false },
      { id: 'a', imageUrl: '/assets/aistudio/image_bccddb1c.png', altText: 'Admin', displayOrder: 1, active: true },
    ]);
    assert.deepEqual(slides.map((s) => s.id), ['a', 'b']);
  });

  it('wraps next and previous slide indices cleanly', () => {
    assert.equal(getNextSlideIndex(2, 3), 0);
    assert.equal(getNextSlideIndex(0, 3), 1);
    assert.equal(getPrevSlideIndex(0, 3), 2);
    assert.equal(getPrevSlideIndex(1, 3), 0);
    assert.equal(getNextSlideIndex(0, 1), 0);
  });

  it('reorders items up and down and normalizes displayOrder sequentially', () => {
    const items = [
      { id: '1', displayOrder: 1 },
      { id: '2', displayOrder: 2 },
      { id: '3', displayOrder: 3 },
    ];
    const movedDown = reorderListItem(items, 0, 'down');
    assert.deepEqual(
      movedDown.map((x) => `${x.id}:${x.displayOrder}`),
      ['2:1', '1:2', '3:3']
    );
    const movedUp = reorderListItem(movedDown, 2, 'up');
    assert.deepEqual(
      movedUp.map((x) => `${x.id}:${x.displayOrder}`),
      ['2:1', '3:2', '1:3']
    );
  });

  it('filters collaborators and professor messages strictly for safe verified entries', () => {
    const collabs = getVisibleCollaborators([
      { id: '1', name: 'Valid Partner', logoUrl: 'https://example.org/logo.png', websiteUrl: 'https://example.org', displayOrder: 2, active: true },
      { id: '2', name: 'Unsafe URL', logoUrl: 'javascript:evil()', displayOrder: 1, active: true },
      { id: '3', name: 'Hidden', logoUrl: 'https://example.org/h.png', displayOrder: 1, active: false },
    ]);
    assert.deepEqual(collabs.map((c) => c.id), ['1']);

    const profs = getVisibleProfessorMessages([
      {
        id: 'p1',
        fullName: 'Dr. Test',
        designation: 'Programme Officer',
        department: 'CSE',
        photoUrl: '',
        quote: 'Service shapes leadership.',
        displayOrder: 1,
        published: true,
      },
      {
        id: 'p2',
        fullName: '',
        designation: 'Faculty',
        department: 'ME',
        photoUrl: '',
        quote: 'Empty name excluded.',
        displayOrder: 2,
        published: true,
      },
    ]);
    assert.deepEqual(profs.map((p) => p.id), ['p1']);
  });

  it('resolves unified merchandise tabs safely', () => {
    assert.equal(resolveMerchandiseTab(null), 'shop');
    assert.equal(resolveMerchandiseTab('cart'), 'cart');
    assert.equal(resolveMerchandiseTab('checkout'), 'checkout');
    assert.equal(resolveMerchandiseTab('orders'), 'orders');
    assert.equal(resolveMerchandiseTab('track'), 'orders');
    assert.equal(resolveMerchandiseTab('unknown'), 'shop');
  });

  it('resolves official Chatra Poreyahat address and coordinates over legacy fallbacks', () => {
    assert.equal(resolveOfficialCampusAddress(''), OFFICIAL_GEC_GODDA_ADDRESS);
    assert.equal(resolveOfficialCampusAddress('Godda, Jharkhand, India'), OFFICIAL_GEC_GODDA_ADDRESS);
    assert.equal(
      resolveOfficialCampusAddress(OFFICIAL_GEC_GODDA_ADDRESS),
      'Vill.: Chatra, P.S.: Poreyahat, Dist.: Godda, Jharkhand – 814153'
    );
    assert.deepEqual(resolveOfficialCampusCoords(24.8286, 87.2135), OFFICIAL_GEC_GODDA_COORDS);
    assert.deepEqual(resolveOfficialCampusCoords(24.6518, 87.2378), { lat: 24.6518, lng: 87.2378 });
  });
});
