const assert = require('node:assert/strict');
const test = require('node:test');
const Release = require('../models/Release');
const {
  getReleases,
  getReleaseById,
  updateRelease,
} = require('../controllers/releaseController');

const releaseId = '507f1f77bcf86cd799439011';

function createResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('rejects deployment while a critical checklist item is unchecked', async () => {
  const originalFindById = Release.findById;
  const originalFindByIdAndUpdate = Release.findByIdAndUpdate;
  Release.findById = async () => ({
    checklist: [{ isCritical: true, checked: false }],
  });
  Release.findByIdAndUpdate = () => {
    throw new Error('Release should not be updated');
  };

  try {
    const res = createResponse();
    await updateRelease(
      { params: { id: releaseId }, body: { status: 'deployed' } },
      res,
    );

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /critical checklist items must be checked/i);
  } finally {
    Release.findById = originalFindById;
    Release.findByIdAndUpdate = originalFindByIdAndUpdate;
  }
});

test('allows deployment when all critical checklist items are checked', async () => {
  const originalFindById = Release.findById;
  const originalFindByIdAndUpdate = Release.findByIdAndUpdate;
  const updatedRelease = { status: 'deployed' };
  Release.findById = async () => ({
    checklist: [{ isCritical: true, checked: true }],
  });
  Release.findByIdAndUpdate = async () => updatedRelease;

  try {
    const res = createResponse();
    await updateRelease(
      { params: { id: releaseId }, body: { status: 'deployed' } },
      res,
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body, updatedRelease);
  } finally {
    Release.findById = originalFindById;
    Release.findByIdAndUpdate = originalFindByIdAndUpdate;
  }
});

test('persists checklist categories and defaults existing items to Pre-Deploy', () => {
  const release = new Release({
    name: 'API release',
    version: '1.0.0',
    checklist: [
      { title: 'Run migrations', category: 'Database' },
      { title: 'Review rollback plan' },
    ],
  });

  assert.equal(release.checklist[0].category, 'Database');
  assert.equal(release.checklist[1].category, 'Pre-Deploy');
});

test('filters releases by optional status and environment', async () => {
  const originalFind = Release.find;
  let actualFilter;
  const results = [{ name: 'Production release' }];
  Release.find = (filter) => {
    actualFilter = filter;
    return { sort: async () => results };
  };

  try {
    const res = createResponse();
    await getReleases(
      { query: { status: 'ready', environment: 'Production' } },
      res,
    );

    assert.deepEqual(actualFilter, {
      status: 'ready',
      environment: 'Production',
    });
    assert.equal(res.body, results);
  } finally {
    Release.find = originalFind;
  }
});

test('returns HTTP 400 for an invalid release ObjectId', async () => {
  const originalFindById = Release.findById;
  Release.findById = () => {
    throw new Error('Database should not be queried for an invalid ID');
  };

  try {
    const res = createResponse();
    await getReleaseById({ params: { id: 'not-an-object-id' } }, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.message, 'Invalid release ID');
  } finally {
    Release.findById = originalFindById;
  }
});

test('allows a deployed release to be rolled back with an optional reason', async () => {
  const originalFindById = Release.findById;
  const originalFindByIdAndUpdate = Release.findByIdAndUpdate;
  const updatedRelease = { status: 'rolled_back', rollbackReason: 'Regression' };
  let update;
  Release.findById = async () => ({ status: 'deployed' });
  Release.findByIdAndUpdate = async (_id, values) => {
    update = values;
    return updatedRelease;
  };

  try {
    const res = createResponse();
    await updateRelease(
      {
        params: { id: releaseId },
        body: { status: 'rolled_back', rollbackReason: 'Regression' },
      },
      res,
    );

    assert.deepEqual(update, {
      status: 'rolled_back',
      rollbackReason: 'Regression',
    });
    assert.equal(res.body, updatedRelease);
  } finally {
    Release.findById = originalFindById;
    Release.findByIdAndUpdate = originalFindByIdAndUpdate;
  }
});

test('rejects rolling back a release that is not deployed', async () => {
  const originalFindById = Release.findById;
  const originalFindByIdAndUpdate = Release.findByIdAndUpdate;
  Release.findById = async () => ({ status: 'ready' });
  Release.findByIdAndUpdate = () => {
    throw new Error('Release should not be updated');
  };

  try {
    const res = createResponse();
    await updateRelease(
      { params: { id: releaseId }, body: { status: 'rolled_back' } },
      res,
    );

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.message, 'Only deployed releases can be rolled back.');
  } finally {
    Release.findById = originalFindById;
    Release.findByIdAndUpdate = originalFindByIdAndUpdate;
  }
});
