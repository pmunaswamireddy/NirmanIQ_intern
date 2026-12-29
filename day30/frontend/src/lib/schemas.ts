import {z} from 'zod';

export const roleSchema=z.enum(['SA','TA','PD','CXO','PM','PE','SE']);
export type RoleCode=z.infer<typeof roleSchema>;

export const ALL_ROLES:RoleCode[]=['SA','TA','PD','CXO','PM','PE','SE'];

export const authUserSchema=z.object({
  id:z.string().min(1).max(120),
  name:z.string().min(1).max(120),
  email:z.string().email().max(150),
  role:roleSchema,
});
export type AuthUser=z.infer<typeof authUserSchema>;

const tokenLikeSchema=z.string().min(10).max(2048).regex(/^[A-Za-z0-9\-_.]+$/,'Invalid token format');

export const authStorageSchema=z.object({
  state:z.object({
    user:authUserSchema.nullable(),
    accessToken:tokenLikeSchema.nullable(),
    refreshToken:tokenLikeSchema.nullable(),
  }),
  version:z.number().optional(),
});

export const uiStorageSchema=z.object({
  state:z.object({
    compactMode:z.boolean(),
    lastSearch:z.string().max(100),
    theme:z.enum(['dark','light']),
  }),
  version:z.number().optional(),
});

export const loginSchema=z.object({
  email:z.string().email('Enter a valid email address'),
  password:z.string().min(1,'Password is required'),
});
export type LoginFormValues=z.infer<typeof loginSchema>;

export const registerSchema=z.object({
  name:z.string().min(2,'Name must be at least 2 characters').max(80),
  email:z.string().email('Enter a valid email address'),
  password:z.string().min(8,'Password must be at least 8 characters').max(72),
  role:z.enum(['SE','PE']),
});
export type RegisterFormValues=z.infer<typeof registerSchema>;

export const createProjectSchema=z.object({
  name:z.string().trim().min(3,'Name must be at least 3 characters').max(100),
  location:z.string().trim().min(2,'Location must be at least 2 characters').max(100),
  status:z.enum(['PLANNING','ACTIVE','COMPLETED','ON_HOLD']),
  initialTowers:z.coerce.number().int().min(0).max(20),
  initialFloors:z.coerce.number().int().min(1).max(60),
});
export type CreateProjectValues=z.infer<typeof createProjectSchema>;

export const createTowerSchema=z.object({
  name:z.string().trim().min(2,'Tower name required').max(60),
  floorCount:z.coerce.number().int().min(1).max(60),
});
export type CreateTowerValues=z.infer<typeof createTowerSchema>;

export const updateFloorSchema=z.object({
  completionPercentage:z.coerce.number().min(0,'Min is 0').max(100,'Max is 100'),
});
export type UpdateFloorValues=z.infer<typeof updateFloorSchema>;

export const createIssueSchema=z.object({
  title:z.string().trim().min(3,'Title must be at least 3 characters').max(120),
  description:z.string().trim().min(3,'Description required').max(500),
  severity:z.enum(['LOW','MEDIUM','HIGH','CRITICAL']),
  towerName:z.string().trim().max(60).optional(),
  floorNumber:z.coerce.number().int().min(1).max(100).optional(),
  assigneeEmail:z.string().email('Enter valid assignee email'),
});
export type CreateIssueValues=z.infer<typeof createIssueSchema>;

export const createCommentSchema=z.object({
  body:z.string().trim().min(2,'Comment is too short').max(500),
  floorNumber:z.coerce.number().int().min(1).max(100).optional(),
});
export type CreateCommentValues=z.infer<typeof createCommentSchema>;

export const adminCreateUserSchema=z.object({
  name:z.string().trim().min(2,'Name required').max(80),
  email:z.string().email('Enter valid email'),
  password:z.string().min(8,'Min 8 characters').max(72),
  role:roleSchema,
});
export type AdminCreateUserValues=z.infer<typeof adminCreateUserSchema>;

export const changePasswordSchema=z.object({
  currentPassword:z.string().min(1,'Current password required'),
  newPassword:z.string().min(8,'Min 8 characters').max(72),
});
export type ChangePasswordValues=z.infer<typeof changePasswordSchema>;

export const ROLE_RANK:Record<RoleCode,number>={
  SA:7,TA:6,PD:5,CXO:4,PM:3,PE:2,SE:1,
};

export function hasMinRole(user:AuthUser|null,minRole:RoleCode):boolean{
  if(!user) return false;
  return (ROLE_RANK[user.role]||0)>=(ROLE_RANK[minRole]||99);
}
