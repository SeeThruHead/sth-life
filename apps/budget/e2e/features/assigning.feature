Feature: Assigning money
  Money in Ready to Assign is given a job by assigning it to a category. Assigning sets the category's
  amount for the month, so a second assignment replaces the first.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Rent" to "Bills"

  Scenario: Assigning money moves it from Ready to Assign into the category
    When I assign "400.00" to "Rent"
    Then "Rent" in "Bills" has "$400.00" assigned, "$0.00" activity and "$400.00" available
    And Ready to Assign is "$600.00"
    And the server stores the phone's "v1.MoneyAssigned"
    When I reload the page
    Then "Rent" in "Bills" has "$400.00" assigned, "$0.00" activity and "$400.00" available
    And Ready to Assign is "$600.00"

  Scenario: Assigning again replaces what was assigned
    When I assign "400.00" to "Rent"
    And I assign "250.00" to "Rent"
    Then "Rent" in "Bills" has "$250.00" assigned, "$0.00" activity and "$250.00" available
    And Ready to Assign is "$750.00"
