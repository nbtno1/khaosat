"use client";
import {createContext,useContext} from "react";
import type {UserRole} from "@/models/User";
export interface AdminUser {id:string;username:string;fullName:string;role:UserRole;roleLabel:string;organization:string;assignedProvinceCodes:string[]}
export const AdminSessionContext=createContext<AdminUser|null>(null);
export function useAdminSession():AdminUser {const user=useContext(AdminSessionContext);if(!user)throw new Error("Phiên quản trị chưa sẵn sàng");return user;}
