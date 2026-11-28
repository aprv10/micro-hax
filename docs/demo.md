# Formation demo

1. Start the API and web client using the [README](../README.md).
2. Open the [demo page](http://localhost:5173/demo) and choose Maya Chen. Home shows Maya’s Campus Carbon Map project and open projects from other sample accounts.
3. Open Profile and select the pencil icon. Add a contribution skill, a skill to learn, and a weekly time block. Save and reload to see the changes in the profile summary.
4. Create a project. Describe the idea, add a frontend role, and make React level 3 a required skill. Set a deadline or shared working time if relevant.
5. Open the saved workspace. It shows the owner, role requirements and available places. Reload to confirm it is saved.
6. Sign out, open the demo page again, and sign in as Alex Morgan. Alex can see the recruiting project under Open projects. Alex has a separate profile and project list.
7. Change theme in the sidebar. On a phone, open the sidebar with **Menu**.

Maya's public demo credentials are `maya@formation.example` and `FormationDemo26!`. Enter them on the demo page.

## Match and assemble a team

To try the first-time flow with a configured Supabase project, create a new account and then select **Set up profile** from the signed-in workspace. Add a name, optional skills, and available times, then check the profile before saving. To try role editing, open your project and select **Edit roles** in the Roles section.

1. Sign in as Maya Chen and open **Campus Carbon Map**. In **Find teammates**, select **Suggest a team**. Review the required skill levels, weekly shared blocks and any uncovered roles.
2. Compare the options by who changes and how many hours the team shares. Select **Keep** on one teammate and **Update suggestions** to confirm they stay in the same role. A stricter weekly minimum can uncover a schedule conflict.
3. Select **Draft invitations**, choose two students and edit their messages. Select **Review invitations** to see the exact recipients, roles and messages. Confirm one student’s inbox is empty in a separate browser session.
4. Select **Approve and send** as Maya. The workspace shows each invitation as pending and reserves those places.
5. Sign in as the two invitees in separate sessions. Accept as one student and decline as the other. The active owner workspace will refresh within about ten seconds. Completed and cancelled items move under **History** in Sent invitations.
6. Run matching again as Maya. The confirmed member stays on the team, and a different eligible student can fill the declined role. Alex Morgan and Eli Park both meet the seeded frontend role's React requirement.
7. Send invitations for the remaining roles and accept them. Once every defined role is filled, the project shows **Ready**.

The demo accounts, projects and schedules are synthetic. The matching workflow needs no AI credentials.

As Maya, select **Manage recruitment** from **Campus Carbon Map**. Sort by role fit or filter by role, entry type or status. Expand a fit label to see the skill and shared-time details. On phones, each candidate appears in a list with their message, fit and actions. The owner can accept or reject an application and cancel an invitation that is awaiting reply.

## Discover and apply

1. As Alex Morgan, open **Discover** and look for an open role that needs React. Search **People** to compare students by the skills they offer and the time you share.
2. Open a recruiting project and apply for its frontend role. Switch to that project’s lead in a separate browser session and accept from **Inbox → Applications**.
3. Return to Alex’s inbox and open the team workspace. If the final role is filled, review the kickoff plan.

On Home, enter an idea such as “Help students form study groups before exams” and select **Send**. Read the feedback and open a related project to view its roles. Ask a follow-up question or return to the conversation later from **Saved ideas**. In Discover, choose **For you** to find projects based on your profile.

When you want to lead the idea yourself, select **Draft a project**, then **Edit project draft**. Review the description, roles and team size. Choose **Create project** to save it. With no Groq key, the demo offers starter guidance, keyword matches and a basic editable draft.

## Join with a QR code

1. As the project lead, open the workspace, pick a role in **Team QR codes**, then select **Create join QR**.
2. In a private browser window, open the demo page and sign in as an eligible student. Then open the join link in the same tab. Alex Morgan and Eli Park both meet the React requirement for Maya's sample project.
3. Check the role on the review screen and confirm. The owner sees the new team member and an update in Inbox.
4. Generate another code and revoke it. Opening it as a student shows that it can no longer be used.
