Scripts included:

1) build_pseudo_dataset.py
   - Calls the current AI server endpoints.
   - Copies generated crops into output_dir/<part>/<predicted_label>/...
   - Writes a manifest.csv for later review.

Example:
python build_pseudo_dataset.py ^
  --input-dir C:\images\person_photos ^
  --output-dir C:\dataset_pool ^
  --api-base http://127.0.0.1:9000 ^
  --secret change-me ^
  --mode person

2) review_manifest_tools.py
   - Quick CSV/manifest utilities.
   - summary: count by part / label / review status
   - relabel: rename a predicted label in the manifest and optionally move files
   - mark: mark a label as approved / rejected / pending

Example:
python review_manifest_tools.py summary --manifest C:\dataset_pool\manifest.csv
