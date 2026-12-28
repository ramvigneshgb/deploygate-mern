const Release = require('../models/Release');
const mongoose = require('mongoose');

function isInvalidId(id) {
  return !mongoose.isValidObjectId(id);
}

function invalidIdResponse(res) {
  return res.status(400).json({ message: 'Invalid release ID' });
}

async function getReleases(req, res) {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.environment) filter.environment = req.query.environment;

  const releases = await Release.find(filter).sort({ updatedAt: -1 });
  res.json(releases);
}

async function getReleaseById(req, res) {
  if (isInvalidId(req.params.id)) {
    return invalidIdResponse(res);
  }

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
  if (isInvalidId(req.params.id)) {
    return invalidIdResponse(res);
  }

  if (req.body.status === 'deployed' || req.body.status === 'rolled_back') {
    const existingRelease = await Release.findById(req.params.id);

    if (!existingRelease) {
      return res.status(404).json({ message: 'Release not found' });
    }

    if (
      req.body.status === 'rolled_back' &&
      existingRelease.status !== 'deployed'
    ) {
      return res.status(400).json({
        message: 'Only deployed releases can be rolled back.',
      });
    }

    if (req.body.status === 'rolled_back') {
      const release = await Release.findByIdAndUpdate(
        req.params.id,
        {
          status: 'rolled_back',
          ...(req.body.rollbackReason !== undefined && {
            rollbackReason: req.body.rollbackReason,
          }),
        },
        { new: true, runValidators: true },
      );
      return res.json(release);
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
  if (isInvalidId(req.params.id)) {
    return invalidIdResponse(res);
  }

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
