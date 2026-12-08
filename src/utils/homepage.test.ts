import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHomeImpactSummary,
  getActiveOrderedHeroSlides,
  getNextSlideIndex,
  getPrevSlideIndex,
  getVisibleCollaborators,
  getVisibleProfessorMessages,
  getVisibleVoices,
  isLatestUpdateActive,
  partitionLatestUpdates,
  reorderListItem,
  resolveMerchandiseTab,
  sortLatestUpdates,
  OFFICIAL_GEC_GODDA_ADDRESS,
  OFFICIAL_GEC_GODDA_COORDS,
  resolveOfficialCampusAddress,
  resolveOfficialCampusCoords,
} from './homepage.ts';
import type { LatestUpdateItem, ProfessorMessageItem } from '../types/nss.ts';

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

  it('requires both published=true and consentApproved=true in getVisibleVoices', () => {
    const entries: ProfessorMessageItem[] = [
      {
        id: 'v-ok',
        fullName: 'Asha Kumari',
        designation: 'Student Volunteer',
        department: 'EEE',
        photoUrl: 'https://example.org/asha.jpg',
        quote: 'NSS shaped my teamwork.',
        displayOrder: 2,
        published: true,
        consentApproved: true,
      },
      {
        id: 'v-noconsent',
        fullName: 'Ravi Kumar',
        designation: 'Volunteer',
        department: 'ME',
        photoUrl: '',
        quote: 'Consent not checked.',
        displayOrder: 1,
        published: true,
        consentApproved: false,
      },
      {
        id: 'v-draft',
        fullName: 'Meera Devi',
        designation: 'Office Bearer',
        department: 'Mining',
        photoUrl: '',
        quote: 'Still draft.',
        displayOrder: 1,
        published: false,
        consentApproved: true,
      },
    ];
    assert.deepEqual(getVisibleVoices(entries).map((v) => v.id), ['v-ok']);
  });

  it('filters expired, legacy Recruitment, or unsafe Latest Updates and partitions Announcements vs UpcomingEvent', () => {
    const sampleUpdates: LatestUpdateItem[] = [
      {
        id: 'u1',
        category: 'Announcement',
        title: 'Special Camp Circular',
        summary: 'Orientation at 10 AM.',
        publishedDate: '2026-10-01',
        expiryDate: '2026-10-20',
        priority: 5,
        pinned: false,
        publishStatus: 'Published',
      },
      {
        id: 'u2',
        category: 'Announcement',
        title: 'Pinned Exam Notice',
        summary: 'Important briefing.',
        publishedDate: '2026-09-25',
        priority: 1,
        pinned: true,
        publishStatus: 'Published',
      },
      {
        id: 'u3',
        category: 'Announcement',
        title: 'Expired Announcement',
        summary: 'Past deadline.',
        publishedDate: '2026-10-02',
        expiryDate: '2026-10-05',
        priority: 20,
        pinned: false,
        publishStatus: 'Published',
      },
      {
        id: 'u4',
        category: 'UpcomingEvent',
        title: 'Blood Donation Drive',
        summary: 'Campus auditorium.',
        publishedDate: '2026-10-08',
        priority: 10,
        pinned: false,
        publishStatus: 'Published',
        actionUrl: '/events',
      },
      {
        id: 'u-bad-url',
        category: 'Announcement',
        title: 'Unsafe Link',
        summary: 'Blocked.',
        publishedDate: '2026-10-08',
        priority: 100,
        pinned: true,
        publishStatus: 'Published',
        actionUrl: 'javascript:alert(1)',
      },
      {
        id: 'u-legacy-recruitment',
        category: 'Recruitment' as LatestUpdateItem['category'],
        title: 'Legacy Recruitment Notice',
        summary: 'Should stay hidden.',
        publishedDate: '2026-10-08',
        priority: 100,
        pinned: true,
        publishStatus: 'Published',
      },
      {
        id: 'u-draft',
        category: 'UpcomingEvent',
        title: 'Unpublished Draft',
        summary: 'Hidden.',
        publishedDate: '2026-10-09',
        priority: 50,
        pinned: false,
        publishStatus: 'Draft',
      },
    ];

    assert.equal(isLatestUpdateActive(sampleUpdates[0], '2026-10-10'), true);
    assert.equal(isLatestUpdateActive(sampleUpdates[2], '2026-10-10'), false);
    assert.equal(isLatestUpdateActive(sampleUpdates[4], '2026-10-10'), false);
    assert.equal(isLatestUpdateActive(sampleUpdates[5], '2026-10-10'), false);

    const partitioned = partitionLatestUpdates(sampleUpdates, '2026-10-10');
    assert.deepEqual(partitioned.announcements.map((u) => u.id), ['u2', 'u1']);
    assert.deepEqual(partitioned.upcomingEvents.map((u) => u.id), ['u4']);

    const sorted = sortLatestUpdates([sampleUpdates[0], sampleUpdates[1], sampleUpdates[3]]);
    assert.deepEqual(sorted.map((u) => u.id), ['u2', 'u4', 'u1']);
  });

  it('computes Impact stats with strict 0 defaults and prefers live activity count when present', () => {
    assert.deepEqual(
      computeHomeImpactSummary({
        statistics: {
          totalVolunteers: 0,
          totalActivities: 0,
          totalEvents: 0,
          communityOutreachInitiatives: 0,
          bloodDonationInitiatives: 0,
          totalVerifiedHours: 0,
        },
        liveActivitiesCount: 0,
        visitorCount: 0,
      }),
      {
        volunteers: 0,
        activitiesCompleted: 0,
        verifiedHours: 0,
        websiteVisitors: 0,
      }
    );

    assert.deepEqual(
      computeHomeImpactSummary({
        statistics: {
          totalVolunteers: 45,
          totalActivities: 3,
          totalEvents: 4,
          communityOutreachInitiatives: 2,
          bloodDonationInitiatives: 1,
          totalVerifiedHours: 312.5,
        },
        liveActivitiesCount: 8,
        visitorCount: 120,
      }),
      {
        volunteers: 45,
        activitiesCompleted: 8,
        verifiedHours: 312.5,
        websiteVisitors: 120,
      }
    );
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
