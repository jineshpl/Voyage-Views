'use strict';

const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');

/**
 * Where uploaded photos go. Uses Cloudinary when CLOUDINARY_URL is set,
 * otherwise writes them to a local folder served at /uploads, so the app
 * runs with no third-party account.
 */
function createImageStore({ cloudinaryUrl = process.env.CLOUDINARY_URL, uploadDir } = {}) {
    if (cloudinaryUrl) {
        const { v2: cloudinary } = require('cloudinary');
        cloudinary.config({ secure: true }); // reads CLOUDINARY_URL
        return {
            kind: 'cloudinary',
            save(file) {
                return new Promise((resolve, reject) => {
                    cloudinary.uploader
                        .upload_stream({ folder: 'voyage-views' }, (err, result) =>
                            err ? reject(err) : resolve({ id: result.public_id, url: result.secure_url })
                        )
                        .end(file.buffer);
                });
            },
            async remove(id) {
                await cloudinary.uploader.destroy(id);
            },
        };
    }

    const dir = uploadDir || path.join(__dirname, '..', '..', 'uploads');
    return {
        kind: 'local',
        dir,
        async save(file) {
            await fs.mkdir(dir, { recursive: true });
            const ext = { 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' }[file.mimetype] || '.jpg';
            const name = crypto.randomBytes(12).toString('hex') + ext;
            await fs.writeFile(path.join(dir, name), file.buffer);
            return { id: name, url: `/uploads/${name}` };
        },
        async remove(id) {
            if (!/^[a-f0-9]{24}\.(jpg|png|webp|gif)$/.test(id)) return; // only files we wrote
            await fs.rm(path.join(dir, id), { force: true });
        },
    };
}

module.exports = { createImageStore };
