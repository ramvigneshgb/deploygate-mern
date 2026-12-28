const express = require('express');
const {
  getReleases,
  getReleaseById,
  createRelease,
  updateRelease,
  deleteRelease,
} = require('../controllers/releaseController');

const router = express.Router();

router.route('/').get(getReleases).post(createRelease);
router
  .route('/:id')
  .get(getReleaseById)
  .put(updateRelease)
  .patch(updateRelease)
  .delete(deleteRelease);

module.exports = router;
