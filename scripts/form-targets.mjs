/** Live application forms to try, and a made-up person. Used by the form tests, which never press Submit. */
const json = async url => (await fetch(url, { signal: AbortSignal.timeout(20_000) })).json();
const inIndia = place => /india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|gurugram|noida|delhi/i.test(place || "");

export async function targets() {
  const list = [];
  for (const board of ["groww", "druva", "sigmoid", "payoneer", "inmobi"]) {
    const job = (await json(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs`)).jobs?.find(j => inIndia(j.location?.name));
    if (job) list.push(["Greenhouse", board, `https://job-boards.greenhouse.io/embed/job_app?for=${board}&token=${job.id}`]);
  }
  for (const board of ["paytm", "meesho", "cred", "acceldata"]) {
    const job = (await json(`https://api.lever.co/v0/postings/${board}?mode=json`)).find?.(j => inIndia(j.categories?.location));
    if (job) list.push(["Lever", board, `${job.hostedUrl}/apply`]);
  }
  for (const board of ["sarvam", "atlan", "composio"]) {
    const job = (await json(`https://api.ashbyhq.com/posting-api/job-board/${board}`)).jobs?.[0];
    if (job) list.push(["Ashby", board, `${job.jobUrl}/application`]);
  }
  return list;
}

export const profile = {
  fullName: "Test Candidate", email: "test@example.com", phone: "9000000000", city: "Bengaluru",
  linkedin: "https://example.com/in/test", github: "https://example.com/gh", portfolio: "https://example.com",
  currentRole: "Developer", yearsExperience: "2", expectedCtc: "600000", noticePeriod: "30 days", coverLetter: "Test only.",
};
