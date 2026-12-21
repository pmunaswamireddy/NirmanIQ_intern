import {z} from 'zod';

export const roleSchema=z.enum(['SA','TA','PD','CXO','PM','PE','SE']);
export type RoleCode=z.infer<typeof roleSchema>;

export const authUserSchema=z.object({
  id:z.string().min(1),
  name:z.string().min(1),
  email:z.string().email(),
  role:roleSchema,
});
export type AuthUser=z.infer<typeof authUserSchema>;

export const authStorageSchema=z.object({
  state:z.object({
    user:authUserSchema.nullable(),
    accessToken:z.string().min(10).nullable(),
    refreshToken:z.string().min(10).nullable(),
  }),
  version:z.number().optional(),
});

export const uiStorageSchema=z.object({
  state:z.object({
    compactMode:z.boolean(),
    lastSearch:z.string(),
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

export const ROLE_RANK:Record<RoleCode,number>={
  SA:7,TA:6,PD:5,CXO:4,PM:3,PE:2,SE:1,
};

export function hasMinRole(user:AuthUser|null,minRole:RoleCode):boolean{
  if(!user) return false;
  return (ROLE_RANK[user.role]||0)>=(ROLE_RANK[minRole]||99);
}
