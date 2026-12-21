export async function saveCloudChanges(repo, previous, next) {
  // Save companies before their events. Existing records are never deleted.
  for (const company of next.companies) {
    const old = previous.companies.find(c => c.id === company.id);
    if (JSON.stringify(old) !== JSON.stringify(company)) await repo.saveCompany(company);
  }
  for (const event of next.events) {
    const old = previous.events.find(e => e.id === event.id);
    if (JSON.stringify(old) !== JSON.stringify(event)) await repo.saveEvent(event);
  }
}
