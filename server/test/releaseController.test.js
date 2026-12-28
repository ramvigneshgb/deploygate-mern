const assert = require('node:assert/strict');
const test = require('node:test');
const Release = require('../models/Release');
const { updateRelease } = require('../controllers/releaseController');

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
      { params: { id: 'release-id' }, body: { status: 'deployed' } },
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
      { params: { id: 'release-id' }, body: { status: 'deployed' } },
      res,
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body, updatedRelease);
  } finally {
    Release.findById = originalFindById;
    Release.findByIdAndUpdate = originalFindByIdAndUpdate;
  }
});
