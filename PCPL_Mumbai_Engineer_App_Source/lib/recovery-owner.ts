import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../app/chatgpt-auth';
export async function recoveryOwner(){
 const owner=(env as unknown as Record<string,string>).PCPL_RECOVERY_OWNER_EMAIL?.trim().toLowerCase();
 const user=await getChatGPTUser();
 return {user,allowed:!!owner&&!!user?.userId&&user.email.trim().toLowerCase()===owner};
}
