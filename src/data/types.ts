export type Lang = 'en' | 'ja';
export type Text = Record<Lang, string>;

export type Family =
  | 'messaging'
  | 'compute'
  | 'networking'
  | 'storage-db'
  | 'security-ops'
  | 'analytics-ai';

export interface Service {
  /** Matches /public/aws-icons/<id>.svg */
  id: string;
  /** Short name printed on the card. */
  name: string;
  fullName: string;
  family: Family;
  category: Text;
  /** Reading-card hints, hardest (300 pts) to easiest (100 pts). They never name the service. */
  clues: [Text, Text, Text];
  /** What the service is responsible for, as a noun phrase. */
  responsibility: Text;
  /** The condition under which you pick it; reads naturally after "Pick it when" / before 「なら、これ」. */
  whenToPick: Text;
  /** Peers players mix it up with, most confusable first. */
  confusedWith: string[];
  /** Availability caveat shown after the slap. */
  note?: Text;
}
