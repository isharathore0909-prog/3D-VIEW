"""
Tree Point Cloud & 3D File Upload Manager
Handles:
  - Drag-and-drop & file picker uploads
  - Chunked large-file upload with progress tracking
  - Interrupted upload resume & status checking
  - Temporary processing storage
  - File integrity (checksum) validation and inspection
  - Disk space protection and memory-bounded operations
"""

import os
import shutil
import hashlib
import json

class TreeUploadManager:
    def __init__(self, uploads_dir="uploads", chunks_dir="uploads/chunks"):
        self.uploads_dir = uploads_dir
        self.chunks_dir = chunks_dir
        os.makedirs(self.uploads_dir, exist_ok=True)
        os.makedirs(self.chunks_dir, exist_ok=True)

    def check_disk_space(self, required_bytes=100 * 1024 * 1024):
        """Ensures at least required_bytes free disk space exists before writing."""
        try:
            total, used, free = shutil.disk_usage(self.uploads_dir)
            if free < required_bytes:
                raise OSError(f"Insufficient disk space: required {required_bytes / (1024*1024):.1f} MB, available {free / (1024*1024):.1f} MB.")
            return free
        except OSError:
            raise
        except Exception:
            return 1024 * 1024 * 1024

    def get_upload_status(self, upload_id):
        """Returns existing chunk indices and progress for an upload_id to allow resuming."""
        job_chunk_dir = os.path.join(self.chunks_dir, upload_id)
        if not os.path.exists(job_chunk_dir):
            # Check if file is already assembled in uploads_dir
            if os.path.exists(self.uploads_dir):
                for f in os.listdir(self.uploads_dir):
                    if f.startswith(f"{upload_id}_"):
                        p = os.path.join(self.uploads_dir, f)
                        return {
                            "upload_id": upload_id,
                            "exists": True,
                            "assembled": True,
                            "file_path": p,
                            "file_size": os.path.getsize(p),
                            "uploaded_chunks": [],
                            "chunk_count": 0
                        }
            return {
                "upload_id": upload_id,
                "exists": False,
                "assembled": False,
                "uploaded_chunks": [],
                "chunk_count": 0
            }

        chunks = []
        total_size = 0
        for item in sorted(os.listdir(job_chunk_dir)):
            if item.startswith("part_"):
                try:
                    idx = int(item.replace("part_", ""))
                    p = os.path.join(job_chunk_dir, item)
                    chunks.append(idx)
                    total_size += os.path.getsize(p)
                except Exception:
                    pass

        return {
            "upload_id": upload_id,
            "exists": True,
            "assembled": False,
            "uploaded_chunks": chunks,
            "chunk_count": len(chunks),
            "bytes_uploaded": total_size
        }

    def save_chunk(self, upload_id, chunk_index, total_chunks, chunk_bytes):
        # Verify disk space
        self.check_disk_space(len(chunk_bytes) * 2)

        job_chunk_dir = os.path.join(self.chunks_dir, upload_id)
        os.makedirs(job_chunk_dir, exist_ok=True)
        chunk_path = os.path.join(job_chunk_dir, f"part_{chunk_index:06d}")
        
        # Write to temporary file then atomic rename for crash consistency
        temp_chunk_path = chunk_path + ".tmp"
        with open(temp_chunk_path, "wb") as f:
            f.write(chunk_bytes)
        if os.path.exists(chunk_path):
            try: os.remove(chunk_path)
            except Exception: pass
        os.rename(temp_chunk_path, chunk_path)
        
        # Check how many chunks exist
        existing = [item for item in os.listdir(job_chunk_dir) if item.startswith("part_")]
        return len(existing), total_chunks

    def cancel_upload(self, upload_id):
        """Cancels an in-flight upload and cleans up chunk files."""
        job_chunk_dir = os.path.join(self.chunks_dir, upload_id)
        if os.path.exists(job_chunk_dir):
            try:
                shutil.rmtree(job_chunk_dir)
                return True
            except Exception:
                pass
        return False

    def compute_file_hash(self, file_path, algorithm="sha256"):
        """Computes streaming file hash without loading entire file into memory."""
        h = hashlib.sha256() if algorithm == "sha256" else hashlib.md5()
        with open(file_path, "rb") as f:
            while True:
                chunk = f.read(65536)
                if not chunk: break
                h.update(chunk)
        return h.hexdigest()

    def assemble_file(self, upload_id, filename, total_chunks, expected_hash=None):
        job_chunk_dir = os.path.join(self.chunks_dir, upload_id)
        final_dest = os.path.join(self.uploads_dir, f"{upload_id}_{filename}")

        # Check disk space for full assembly
        chunks_size = sum(
            os.path.getsize(os.path.join(job_chunk_dir, f"part_{i:06d}"))
            for i in range(total_chunks)
            if os.path.exists(os.path.join(job_chunk_dir, f"part_{i:06d}"))
        )
        self.check_disk_space(chunks_size + 10 * 1024 * 1024)

        temp_dest = final_dest + ".assembling"
        with open(temp_dest, "wb") as outfile:
            for i in range(total_chunks):
                part_path = os.path.join(job_chunk_dir, f"part_{i:06d}")
                if not os.path.exists(part_path):
                    if os.path.exists(temp_dest):
                        try: os.remove(temp_dest)
                        except Exception: pass
                    raise IOError(f"Missing chunk {i} of {total_chunks} for upload {upload_id}")
                with open(part_path, "rb") as infile:
                    shutil.copyfileobj(infile, outfile, length=1024*1024)

        # Integrity verification
        if expected_hash:
            computed = self.compute_file_hash(temp_dest, "sha256")
            if computed.lower() != expected_hash.lower():
                try: os.remove(temp_dest)
                except Exception: pass
                raise ValueError(f"Checksum mismatch on assembled file: expected {expected_hash}, calculated {computed}")

        if os.path.exists(final_dest):
            try: os.remove(final_dest)
            except Exception: pass
        os.rename(temp_dest, final_dest)

        # Clean up chunk parts
        try:
            shutil.rmtree(job_chunk_dir)
        except Exception:
            pass

        return final_dest
