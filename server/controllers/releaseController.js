const Release = require('../models/Release');

async function getReleases(req, res) {
  const releases = await Release.find().sort({ updatedAt: -1 });
  res.json(releases);
}

async function getReleaseById(req, res) {
  const release = await Release.findById(req.params.id);

  if (!release) {
    return res.status(404).json({ message: 'Release not found' });
  }

  res.json(release);
}

async function createRelease(req, res) {
  const release = await Release.create(req.body);
  res.status(201).json(release);
}

async function updateRelease(req, res) {
  if (req.body.status === 'deployed') {
    const existingRelease = await Release.findById(req.params.id);

    if (!existingRelease) {
      return res.status(404).json({ message: 'Release not found' });
    }

    const checklist =
      req.body.checklist === undefined
        ? existingRelease.checklist
        : req.body.checklist;
    const hasUncheckedCriticalItem = checklist.some(
      (item) => item.isCritical === true && item.checked === false,
    );

    if (hasUncheckedCriticalItem) {
      return res.status(400).json({
        message: 'Cannot deploy release: all critical checklist items must be checked.',
      });
    }
  }

  const release = await Release.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!release) {
    return res.status(404).json({ message: 'Release not found' });
  }

  res.json(release);
}

async function deleteRelease(req, res) {
  const release = await Release.findByIdAndDelete(req.params.id);

  if (!release) {
    return res.status(404).json({ message: 'Release not found' });
  }

  res.status(204).end();
}

module.exports = {
  getReleases,
  getReleaseById,
  createRelease,
  updateRelease,
  deleteRelease,
};
