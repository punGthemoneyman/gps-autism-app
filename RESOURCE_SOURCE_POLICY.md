# Resource source and freshness policy

## Current behavior

The resource directory uses federal agency pages that let families select a state or search locally, alongside CMS NPPES provider results fetched when a search is submitted. The app shows when the NPPES query ran. Government source pages remain responsible for their current program details, contacts, and eligibility rules.

The ten condition areas already supported by GPS Autism organize the evaluation guide. Resource links are broad disability and family supports and do not claim that a specific program serves every condition.

## Safe freshness rules

1. Fetch records from an official live API at search time when an API is available; show its source and query time.
2. Link to the agency's current directory when program data is not available through a stable public API.
3. Never treat an agency webpage's changed timestamp or successful HTTP response as proof that eligibility, benefits, or legal guidance has been checked.
4. Review authored eligibility summaries against the responsible agency before updating them. Keep old versions in Git and note review date/source in `RESOURCE_UPDATE_LOG.md`.
5. Do not rank providers or label them verified from NPI registration alone.

## Needed for unattended recurring updates

A production automatic review system still needs a scheduled job, a maintained allowlist of authoritative source endpoints, durable storage for last-checked time and change candidates, failure monitoring, an owner/staff review queue, and a tested publishing path. It should propose changes when official pages or feeds change, but require a person to approve changes to eligibility or service descriptions. Until those pieces are deployed and observed running, do not describe the app as automatically monitoring or updating every state resource.

## Provider taxonomy licensing

The CMS NPI lookup filters on NUCC provider-taxonomy descriptions. NUCC says a license is required for commercial use of its Provider Taxonomy Code Set. Before using this search in a paid/commercial release, obtain the required license or replace the taxonomy-based filter with an appropriately licensed alternative. Source: <https://www.nucc.org/index.php/code-sets-mainmenu-41/provider-taxonomy-mainmenu-40/csv-mainmenu-57>.
