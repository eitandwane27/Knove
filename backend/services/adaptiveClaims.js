// These checks catch explicit dependencies even in optional copy. Semantic fit
// and originality still need representative previews before release.
const rules = [
  ["permissions", /\b(?:signed?[ -]?in|sign[ -]?in|log[ -]?in|logged[ -]?in|accounts?|passwords?|authenticat\w*|authoriz\w*|role[ -]based|permissions?|only (?:an? |the )?(?:organizers?|admins?|moderators?|owners?)|access control)\b/i, "permission checks or accounts"],
  ["realtime", /\b(?:real[ -]?time|websockets?|server.sent events|live (?:updates?|sync\w*|feed)|(?:another|other|second) (?:browser|device|screen|tab)|without (?:a )?(?:refresh\w*|reload\w*)|across devices|other devices|stream\w* .{0,30}live|sync\w* .{0,24}(?:devices|browsers|tabs))\b/i, "real-time updates"],
  ["relatedData", /\b(?:relational|foreign keys?|joins? (?:the |two )?tables?|linked (?:records|tables)|related (?:records|tables)|relationships between|multiple tables|table and (?:a |an )?(?:\w+ ){0,3}table|separate (?:records|tables))\b/i, "related records"],
  ["saveToDatabase", /\b(?:databases?|mongodb|postgres\w*|mysql|sqlite|firebase|supabase|local[ -]?storage|indexeddb|sessionstorage|persist\w*|on (?:return|reload)|after (?:a )?(?:refresh\w*|reload\w*)|survive\w* (?:a )?(?:refresh|reload)|next visit)\b/i, "persistent storage"],
  ["buildApi", /\b(?:your (?:own )?(?:API|endpoint|server)|server[ -]?side|backend|back.end|express\.js|node\.js|POST request|POST endpoint)\b/i, "server work"],
  ["useApi", /\b(?:(?:external|third.party|public|remote|live|store|sports|game|steam|espn|riot|nba) (?:data |prices? )?(?:apis?|feeds?|integration)|fetch\w* (?:live|remote)|third.party service)\b/i, "external services"],
  ["manageState", /\b(?:shared state|synchroni[zs]\w* (?:multiple |the )?(?:panels|components|views)|keep (?:multiple |two )?(?:panels|views|components) in sync)\b/i, "synchronized UI state"],
  ["updateData", /\b(?:increment\w*|decrement\w*|running (?:total|count)|add (?:a |one )?point|undo the last|track (?:the )?changes)\b/i, "local data updates"],
];
const unsupported = /\b(?:stripe|payments?|credit cards?|paid (?:api|access)|private data|real participants|scrap(?:e|ing)|background (?:jobs?|workers?)|cron|scheduled (?:tasks?|checks?)|push notifications?|machine learning|video processing|image recognition|oauth|socket\.io|websockets?|server.sent events|seat (?:picker|map|selection)|(?:book|reserve|choose|select) (?:a |your )?seats?)\b/i;

function adaptiveClaims(brief, scope) {
  const text = Object.values(brief).join(" ");
  const has = skill => scope.allowedSkills.includes(skill);
  if (/\b(?:seat(?:s|ing)? (?:book\w*|reserv\w*|pick\w*|select\w*|chart|map)|(?:pick|reserve|book|select|choose) (?:\w+ ){0,3}seats?)\b/i.test(text)) {
    return "omit seat reservations and selection";
  }
  if (!has("buildApi") && /\b(?:servers?|(?:POST|PUT|PATCH|DELETE)\s+(?:\/|requests?|routes?)|(?:create|write|build|implement|add) (?:\w+ ){0,3}(?:endpoints?|api|routes?))\b/i.test(text)) {
    return "keep API use read-only without creating a server";
  }
  const namedService = /\b(?!(?:The|Your|An|Own|Our|This|Local|Sample|My|REST) )(?:[A-Z][\w.-]+(?:'s|’s)? (?:API|endpoint)|(?:[Ff]etch|[Rr]ead|[Ll]oad|[Pp]ull|[Rr]etrieve)\w* [^.]{0,50} from (?:[A-Z]\w+|https?:\/\/))/;
  if (!has("useApi") && namedService.test(text)) {
    return "omit external integrations and use only the app’s own data";
  }
  if (unsupported.test(text.replace(/\b(?:lane|decorative|colored|border|accent) stripe\b/gi, ""))) return "omit unsupported tools, services, processing and reservations";
  for (const [skill, pattern, claim] of rules) {
    if (!has(skill) && pattern.test(text)) return "remove " + claim + " from every field";
  }
  if (!has("useApi") && !has("buildApi") && /\b(?:apis?|endpoints?|fetch\w*|servers?|HTTP|JSON requests?)\b/i.test(text)) {
    return "use local examples without an API or server";
  }
  if (scope.starter && (!/["“][^"”]+["”]/.test(brief.firstTask) || !/\b(?:heading|h1)\b/i.test(brief.firstTask))) {
    return "give an exact heading in double quotes in firstTask";
  }
  if (scope.pageOnly && /\b(?:controls?|forms?|input fields?|scripts?|sliders?|checkbox\w*|hover|interactive|search bar)\b/i.test(text)) {
    return "use only static text, color and layout";
  }
  const frameworks = text.match(/\b(?:React|Next\.js|Vue|Svelte|Angular)\b/gi) ?? [];
  if (frameworks.some(name => name.toLowerCase() !== scope.framework?.toLowerCase())) return "omit unselected frameworks";
  return null;
}

module.exports = { adaptiveClaims };
