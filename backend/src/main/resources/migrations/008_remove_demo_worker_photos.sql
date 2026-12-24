-- The bundled demo worker photos were removed from the frontend. Uploaded photos are data URLs and stay.
UPDATE users
SET profile_image_url = NULL
WHERE profile_image_url IN ('/images/worker-electrician.jpg', '/images/worker-plumber.jpg', '/images/worker-mason.jpg');
