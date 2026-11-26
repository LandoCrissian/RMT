export type StudioReviewItem={id:string;kind:'profile'|'announcement'|'event';status:string;at:number};
export type BuilderStudioReport={
 projectId:string; generatedAt:number; metrics:{saves:number;followers:number;views7d:number|null;coverageDays:number};
 review:StudioReviewItem[]; upcoming:{id:string;title:string;startsAt:number;es?:{title:string}}[];
};
