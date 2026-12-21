import multer from "multer";

const memoryStorage =
multer.memoryStorage();

export const upload =
multer({
  storage:
    memoryStorage,

  limits: {
    fileSize:
      15 *
      1024 *
      1024,
  },
});

export default upload;